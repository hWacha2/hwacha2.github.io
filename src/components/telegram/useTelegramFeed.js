import {onScopeDispose, ref, unref, watch} from 'vue'
import {parseTelegramFeed} from './parseTelegram'
import {createTranslator} from './translate'
import {mapLimit} from './text'
import {CHANNEL, POSTS_LIMIT, PROXY_BASE} from './constants'

/**
 * Загрузка ленты t.me/s/<channel> + перевод на текущий язык сайта.
 * lang — ref/computed текущего языка (ru/en).
 */
export function useTelegramFeed({lang, channel = CHANNEL, limit = POSTS_LIMIT} = {}) {
  const posts = ref([])
  const channelAvatar = ref('')
  const loading = ref(true)
  const error = ref(false)

  const translator = createTranslator({proxyBase: PROXY_BASE})

  let requestId = 0
  let translationRun = 0
  let controller = null

  async function fetchHtml(target, signal) {
    const urls = [
      `${PROXY_BASE}${encodeURIComponent(target)}`,
      target,
    ]

    for (const url of urls) {
      try {
        const response = await fetch(url, {signal})
        if (response.ok) return await response.text()
      } catch (cause) {
        if (cause?.name === 'AbortError') throw cause
      }
    }
    throw new Error('Не удалось получить HTML Telegram')
  }

  async function applyTranslations(currentRequest) {
    const run = ++translationRun
    const language = unref(lang)

    if (!language || language === 'ru') {
      for (const post of posts.value) {
        post.fullText = post.originalText
        post.quotedText = post.originalQuoted
        post.translated = false

        if (post.poll) {
          if (!post.originalPoll) {
            post.originalPoll = {
              question: post.poll.question,
              options: post.poll.options.map((option) => option.text),
            }
          } else {
            post.poll.question = post.originalPoll.question
            post.poll.options.forEach((option, index) => {
              option.text = post.originalPoll.options[index]
            })
          }
        }
      }
      return
    }

    const jobs = []

    for (const post of posts.value) {
      post.fullText = post.originalText
      post.quotedText = post.originalQuoted
      post.translated = false

      if (post.originalText) {
        jobs.push({target: post, field: 'fullText', source: post.originalText, owner: post})
      }
      if (post.originalQuoted) {
        jobs.push({target: post, field: 'quotedText', source: post.originalQuoted, owner: post})
      }

      if (post.poll) {
        if (!post.originalPoll) {
          post.originalPoll = {
            question: post.poll.question,
            options: post.poll.options.map((option) => option.text),
          }
        } else {
          post.poll.question = post.originalPoll.question
          post.poll.options.forEach((option, index) => {
            option.text = post.originalPoll.options[index]
          })
        }

        if (post.originalPoll.question) {
          jobs.push({target: post.poll, field: 'question', source: post.originalPoll.question, owner: post})
        }
        post.originalPoll.options.forEach((text, index) => {
          if (text) {
            jobs.push({
              target: post.poll.options[index],
              field: 'text',
              source: text,
              owner: post,
            })
          }
        })
      }
    }

    await mapLimit(jobs, 4, async (job) => {
      const translated = await translator.translate(job.source, language)

      // Пока шёл перевод, могли сменить язык или перезагрузить ленту.
      if (currentRequest !== requestId || run !== translationRun) return

      job.target[job.field] = translated
      if (translated !== job.source) job.owner.translated = true
    })
  }

  async function loadPosts() {
    const current = ++requestId
    controller?.abort()
    controller = new AbortController()

    loading.value = true
    error.value = false

    try {
      const html = await fetchHtml(`https://t.me/s/${channel}`, controller.signal)
      if (current !== requestId) return

      const data = parseTelegramFeed(html, {channel, limit})
      if (!data.posts.length) throw new Error('Лента Telegram пуста')

      posts.value = data.posts
      channelAvatar.value = data.channelAvatar

      await applyTranslations(current)
    } catch (cause) {
      if (cause?.name === 'AbortError' || current !== requestId) return
      console.error('[TelegramVerticalList]', cause)
      posts.value = []
      error.value = true
    } finally {
      if (current === requestId) loading.value = false
    }
  }

  if (lang) {
    watch(lang, () => {
      if (posts.value.length) applyTranslations(requestId)
    })
  }

  onScopeDispose(() => controller?.abort())

  loadPosts()

  return {
    posts,
    channelAvatar,
    loading,
    error,
    retry: loadPosts,
  }
}
