<script setup>
import {computed, inject, nextTick, onBeforeUnmount, ref} from 'vue'
import TelegramPost from './telegram/TelegramPost.vue'
import TelegramMediaModal from './telegram/TelegramMediaModal.vue'
import {useTelegramFeed} from './telegram/useTelegramFeed'
import {CHANNEL, CHANNEL_URL} from './telegram/constants'
import {dayKey, formatDay} from './telegram/text'
import './telegram/telegram.css'

const t = inject('t')
const currentLang = inject('currentLang', ref('en'))

const {
  posts,
  channelAvatar,
  loading,
  error,
  retry: retryLoad,
} = useTelegramFeed({lang: currentLang})

const chatContainer = ref(null)
const highlightedPostId = ref(null)
let highlightTimer = null

const locale = computed(() => currentLang.value === 'en' ? 'en-GB' : 'ru-RU')

// ═══ Разделители между днями (как в Telegram) ═══
function showDayDivider(post, idx) {
  const key = dayKey(post.iso)
  if (!key) return false
  if (idx === 0) return true
  return dayKey(posts.value[idx - 1]?.iso) !== key
}

function dayLabel(post) {
  return formatDay(post.iso, locale.value)
}

// ═══ Плоский список всех медиа из всех постов (для перелистывания между постами) ═══
const flatMedia = computed(() => {
  const list = []
  posts.value.forEach((post) => {
    if (post.media && post.media.length) {
      post.media.forEach((media, mediaIdx) => {
        list.push({post, media, mediaIdx})
      })
    }
  })
  return list
})

// ═══ Модалка (только по клику на медиа) ═══
const modalOpen = ref(false)
const modalIndex = ref(0)

function openMedia(post, mediaIdx) {
  const target = flatMedia.value.findIndex(
      (entry) => entry.post === post && entry.mediaIdx === mediaIdx
  )
  if (target === -1) return

  modalIndex.value = target
  modalOpen.value = true
}

function closeModal() {
  modalOpen.value = false
}

// ═══ Скролл к цитируемому сообщению с подсветкой ═══
function scrollToQuoted(post) {
  if (!post.quotedPostId) return

  modalOpen.value = false

  const fallback = () => {
    window.open(
        post.quotedLink || `${CHANNEL_URL}/${post.quotedPostId}`,
        '_blank',
        'noopener'
    )
  }

  // Точное совпадение по id (учитывая элементы альбомов).
  // Если цели нет среди загруженных постов — открываем её в Telegram,
  // а не скроллим к соседнему сообщению.
  if (!post.quotedTargetId) {
    fallback()
    return
  }

  nextTick(() => {
    const container = chatContainer.value
    if (!container) {
      fallback()
      return
    }

    const targetEl = Array.from(container.querySelectorAll('[data-post-id]'))
        .find((element) => element.dataset.postId === post.quotedTargetId)

    if (!targetEl) {
      fallback()
      return
    }

    const containerRect = container.getBoundingClientRect()
    const targetRect = targetEl.getBoundingClientRect()
    const targetScroll = container.scrollTop + (targetRect.top - containerRect.top) - 40

    container.scrollTo({top: targetScroll, behavior: 'smooth'})

    highlightedPostId.value = post.quotedTargetId
    if (highlightTimer) clearTimeout(highlightTimer)
    highlightTimer = setTimeout(() => {
      highlightedPostId.value = null
    }, 2500)
  })
}

onBeforeUnmount(() => {
  if (highlightTimer) clearTimeout(highlightTimer)
})
</script>

<template>
  <div id="telegram-vertical">
    <!-- ═══ СОСТОЯНИЕ ЗАГРУЗКИ ═══ -->
    <div v-if="loading" class="tg-chat d-flex flex-column pb-3 px-3">
      <div v-for="n in 4" :key="n" class="tg-msg tg-msg--incoming">
        <div class="tg-msg-bubble">
          <div class="tg-skeleton tg-skeleton-avatar"></div>
          <div class="tg-msg-body">
            <div class="tg-skeleton tg-skeleton-header"></div>
            <div class="tg-skeleton tg-skeleton-img"></div>
            <div class="tg-skeleton tg-skeleton-line mt-2" style="width: 85%;"></div>
            <div class="tg-skeleton tg-skeleton-line mt-1" style="width: 45%;"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- ═══ СОСТОЯНИЕ ОШИБКИ ═══ -->
    <div v-else-if="error" class="tg-error-state">
      <div class="tg-error-icon mb-3">
        <svg viewBox="0 0 204 140" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="cloudGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#ff6b6b"/>
              <stop offset="1" stop-color="#e03131"/>
            </linearGradient>
          </defs>

          <path fill="url(#cloudGrad)"
                d="M94.1 8.6a58 58 0 0 0-33.6 26.9l-3 6H49c-7.3 0-9.3.4-14.3 2.8A49 49 0 0 0 9.9 79.4a48 48 0 0 0 22.5 47.7c9.9 5.6 15.9 6.2 48.9 5 16.2-.6 38.8-1.1 50.3-1.1 33.2-.1 41.5-2 52-12.4 8-8 10.7-14.5 10.7-26.6a32 32 0 0 0-10.8-26.7c-5.6-5.5-7.2-6.5-13.8-8.4l-7.4-2.2-1.1-6.1a53 53 0 0 0-40-40.5 75 75 0 0 0-27.1.5Z"/>
          <path fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" d="M82 63l38 38m0-38-38 38"/>
        </svg>
      </div>
      <p class="text-white mb-3 fw-medium">{{ t('loadError') }}</p>
      <div class="d-flex gap-2 justify-content-center flex-wrap">
        <button class="tg-social-btn tg-btn-steam" @click="retryLoad">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8"/>
            <path d="M21 3v5h-5"/>
            <path d="M21 12a9 9 0 0 1-15.5 6.3L3 16"/>
            <path d="M3 21v-5h5"/>
          </svg>
          {{ t('retry') }}
        </button>
        <a :href="CHANNEL_URL" target="_blank" rel="noopener" class="tg-social-btn tg-btn-telegram">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path
                d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.94 8.03-1.82 8.57c-.13.6-.5.75-.99.46l-2.78-2.04-1.34 1.29c-.15.15-.27.27-.56.27l.2-2.84 5.18-4.68c.22-.2-.05-.3-.35-.12L9.04 12.8l-2.75-.86c-.6-.19-.61-.6.12-.89l10.76-4.15c.5-.19.93.12.77.93z"/>
          </svg>
          {{ t('openChannel') }}
        </a>
      </div>
    </div>

    <!-- ═══ ЧАТ-ЛЕНТА (Telegram style) ═══ -->
    <div v-else class="tg-chat" ref="chatContainer">
      <template v-for="(post, idx) in posts" :key="post.id">
        <div v-if="showDayDivider(post, idx)" class="tg-day-divider">
          <span class="tg-day-label">{{ dayLabel(post) }}</span>
        </div>

        <TelegramPost
            :post="post"
            :channel-avatar="channelAvatar"
            :channel="CHANNEL"
            :highlighted="highlightedPostId === post.id"
            :is-last="idx === posts.length - 1"
            @open-media="openMedia"
            @quote="scrollToQuoted"
        />
      </template>

      <!-- CTA-сообщение -->
      <a
          :href="CHANNEL_URL"
          target="_blank"
          rel="noopener"
          class="tg-msg tg-msg--system"
          @click.stop
      >
        <div class="tg-system-card">
          <div class="tg-cta-icon mb-2">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor">
              <path
                  d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.94 8.03-1.82 8.57c-.13.6-.5.75-.99.46l-2.78-2.04-1.34 1.29c-.15.15-.27.27-.56.27l.2-2.84 5.18-4.68c.22-.2-.05-.3-.35-.12L9.04 12.8l-2.75-.86c-.6-.19-.61-.6.12-.89l10.76-4.15c.5-.19.93.12.77.93z"/>
            </svg>
          </div>
          <h3 class="h6 mb-1 text-white">{{ t('ctaTitle') }}</h3>
          <p class="small text-white-50 mb-2">{{ t('ctaDescription') }}</p>
          <span class="btn btn-sm btn-primary rounded-pill px-4">{{ t('ctaFollow') }}</span>
        </div>
      </a>
    </div>

    <!-- ═══ МОДАЛКА (Telegram-style) ═══ -->
    <!-- Teleport в body: .contglass с backdrop-filter создаёт containing block
         для position: fixed и обрезает модалку внутри карточки -->
    <Teleport to="body">
      <Transition name="tg-modal-fade">
        <TelegramMediaModal
            v-if="modalOpen"
            :items="flatMedia"
            :index="modalIndex"
            :channel-avatar="channelAvatar"
            :channel="CHANNEL"
            @close="closeModal"
            @update:index="modalIndex = $event"
            @quote="scrollToQuoted"
        />
      </Transition>
    </Teleport>
  </div>
</template>
