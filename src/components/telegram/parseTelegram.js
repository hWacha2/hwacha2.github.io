const TELEGRAM = 'https://t.me'

function absoluteUrl(href) {
  if (!href) return ''
  if (href.startsWith('//')) return `https:${href}`
  if (href.startsWith('/')) return `${TELEGRAM}${href}`
  return href
}

function textFrom(element) {
  if (!element) return ''
  const clone = element.cloneNode(true)

  clone.querySelectorAll('br').forEach((node) => node.replaceWith('\n'))
  clone.querySelectorAll('p').forEach((node) => node.append('\n'))

  return (clone.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
}

/** Самые внутренние элементы: Telegram иногда вкладывает text в text. */
function innermost(root, selector) {
  return Array.from(root.querySelectorAll(selector))
      .filter((element) => !element.querySelector(selector))
}

function textOf(root, selector) {
  return textFrom(innermost(root, selector)[0])
}

function imageFromStyle(element) {
  const style = element?.getAttribute('style') || ''
  return style.match(/url\(['"]?([^'")]+)['"]?\)/)?.[1] || ''
}

function collectMedia(message, postLink) {
  const media = []

  const push = (item) => {
    if (!item?.src) return
    if (media.some((existing) => existing.src === item.src)) return
    media.push(item)
  }

  message.querySelectorAll('.tgme_widget_message_photo_wrap').forEach((wrap) => {
    const src = imageFromStyle(wrap)
    push({type: 'image', src, poster: src})
  })

  message.querySelectorAll('.tgme_widget_message_video_player').forEach((player) => {
    const video = player.querySelector('video')
    const src = absoluteUrl(
        video?.getAttribute('data-src')
        || video?.querySelector('source')?.getAttribute('src')
        || video?.getAttribute('src')
        || ''
    )
    const poster = imageFromStyle(player.querySelector('.tgme_widget_message_video_thumb'))

    // blob: — это не ссылка на файл, её нельзя показывать вне страницы Telegram.
    if (src && !src.startsWith('blob:')) {
      push({type: 'video', src, poster})
    } else {
      push({type: 'video_stub', src: `${postLink}?embed=1`, poster, link: postLink})
    }
  })

  message.querySelectorAll('.tgme_widget_message_round_video').forEach((wrap) => {
    const video = wrap.querySelector('video')
    const src = absoluteUrl(video?.getAttribute('data-src') || video?.getAttribute('src') || '')
    const poster = video?.getAttribute('poster') || wrap.querySelector('img')?.getAttribute('src') || ''
    if (src && !src.startsWith('blob:')) push({type: 'video', src, poster})
  })

  message.querySelectorAll('iframe').forEach((frame) => {
    const src = absoluteUrl(frame.getAttribute('src'))
    if (!src) return
    if (/youtube|youtu\.be|vimeo|embed=1/.test(src)) {
      push({type: 'iframe', src, poster: ''})
    }
  })

  return media
}

function parsePoll(message) {
  const pollEl = message.querySelector('.tgme_widget_message_poll')
  if (!pollEl) return null

  const options = Array.from(pollEl.querySelectorAll('.tgme_widget_message_poll_option')).map((option) => ({
    percent: textOf(option, '.tgme_widget_message_poll_option_percent'),
    text: textOf(option, '.tgme_widget_message_poll_option_text'),
  }))

  return {
    question: textOf(pollEl, '.tgme_widget_message_poll_question'),
    type: textOf(pollEl, '.tgme_widget_message_poll_type'),
    options,
    voters: message.querySelector('.tgme_widget_message_voters')?.textContent?.trim() || '',
  }
}

function parseQuote(message, channel) {
  const replyEl = message.querySelector('.tgme_widget_message_reply')
  if (!replyEl) return null

  const href = replyEl.getAttribute('href') || ''
  const id = href.match(/\/(\d+)(?=[?#/]|$)/)?.[1] || ''
  const name = textOf(replyEl, '.tgme_widget_message_author')
  let text = textOf(replyEl, '.tgme_widget_message_text')

  // Медиа-цитата без текста: Telegram отдаёт «Photo» / «Video» в тексте reply.
  if (!text) {
    text = textFrom(replyEl)
    if (name && text.toLowerCase().startsWith(name.toLowerCase())) {
      text = text.slice(name.length).trim()
    }
  }

  return {
    id,
    name,
    text: text || 'Сообщение',
    link: id ? `${TELEGRAM}/${channel}/${id}` : '',
  }
}

function parseAlbums(message, shortId) {
  const ids = new Set()
  if (shortId) ids.add(shortId)

  // У каждого элемента альбома есть ссылка вида /123?single.
  // По ней можно точно сопоставить цитату с постом-альбомом.
  message.querySelectorAll('a[href*="?single"]').forEach((anchor) => {
    const id = anchor.getAttribute('href')?.match(/\/(\d+)\?single/)?.[1]
    if (id) ids.add(id)
  })

  return Array.from(ids)
}

/**
 * HTML страницы t.me/s/<channel> → нормализованный список постов.
 * Чистая функция без Vue и без сети — её легко тестировать.
 */
export function parseTelegramFeed(html, {channel = 'ishwacha', limit = 20} = {}) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const avatarEl = doc.querySelector(
      '.tgme_channel_info_header img, .tgme_page_photo_image img, .tgme_page_photo img, .tgme_header img'
  )
  const channelAvatar = avatarEl?.getAttribute('src')
      || doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
      || ''

  const posts = []

  doc.querySelectorAll('.tgme_widget_message_wrap').forEach((wrap) => {
    const message = wrap.querySelector('.tgme_widget_message')
    if (!message) return
    if ((message.className || '').includes('service')) return

    const dataPost = message.getAttribute('data-post') || ''
    const shortId = dataPost.split('/').pop() || ''
    const postLink = absoluteUrl(message.querySelector('a.tgme_widget_message_date')?.getAttribute('href'))
        || `${TELEGRAM}/${channel}/${shortId}`

    const authorEl = message.querySelector('.tgme_widget_message_author a')
        || doc.querySelector('.tgme_page_title a')
    const authorName = authorEl?.textContent?.trim() || channel
    const authorLink = absoluteUrl(authorEl?.getAttribute('href')) || `${TELEGRAM}/${channel}`

    // Первый текстовый блок вне цитаты — это текст самого поста.
    const textEl = innermost(message, '.tgme_widget_message_text')
        .find((element) => !element.closest('.tgme_widget_message_reply'))
    const fullText = textFrom(textEl)

    const media = collectMedia(message, postLink)
    const poll = parsePoll(message)
    const quoted = parseQuote(message, channel)

    // Пост без текста — нормальный случай (фото/видео/опрос без подписи),
    // его нельзя выбрасывать.
    if (!fullText && !media.length && !poll) return

    const iso = message.querySelector('time[datetime]')?.getAttribute('datetime') || ''
    const views = message.querySelector('.tgme_widget_message_views')?.textContent?.trim() || ''

    posts.push({
      id: dataPost || `${channel}/${shortId}`,
      shortId,
      authorName,
      authorLink,
      title: fullText.substring(0, 60) + (fullText.length > 60 ? '...' : ''),
      fullText,
      originalText: fullText,
      quotedText: quoted?.text || '',
      quotedName: quoted?.name || '',
      quotedPostId: quoted?.id || '',
      quotedTargetId: '',
      quotedLink: quoted?.link || '',
      originalQuoted: quoted?.text || '',
      link: postLink,
      media,
      images: media.filter((item) => item.type === 'image').map((item) => item.src),
      poll,
      albumIds: parseAlbums(message, shortId),
      views,
      iso,
      timestamp: iso ? new Date(iso).getTime() : 0,
      translated: false,
    })
  })

  posts.sort((a, b) => b.timestamp - a.timestamp)
  const limited = posts.slice(0, limit)

  // Точное сопоставление цитаты с постом, включая элементы альбома:
  // цитата на /417 должна вести к посту-альбому /415, а не к соседнему посту.
  const byMessageId = new Map()
  for (const post of limited) {
    for (const messageId of post.albumIds) {
      if (!byMessageId.has(messageId)) byMessageId.set(messageId, post.id)
    }
  }
  for (const post of limited) {
    post.quotedTargetId = post.quotedPostId
        ? (byMessageId.get(post.quotedPostId) || '')
        : ''
  }

  return {
    channelAvatar,
    posts: limited,
  }
}
