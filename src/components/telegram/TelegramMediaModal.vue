<script setup>
import {computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import TelegramQuote from './TelegramQuote.vue'
import {formatFullDate, linkify} from './text'

const props = defineProps({
  items: {type: Array, required: true},
  index: {type: Number, required: true},
  channelAvatar: {type: String, default: ''},
  channel: {type: String, required: true},
})

const emit = defineEmits(['close', 'update:index', 'quote'])

const t = inject('t', (key) => key)
const currentLang = inject('currentLang', ref('ru'))

const rootEl = ref(null)
const activeVideoRef = ref(null)

const currentItem = computed(() => props.items[props.index] || null)
const modalPost = computed(() => currentItem.value?.post || null)
const locale = computed(() => currentLang.value === 'en' ? 'en-GB' : 'ru-RU')
const textHtml = computed(() => linkify(modalPost.value?.fullText || ''))
const dateLabel = computed(() => formatFullDate(modalPost.value?.iso || '', locale.value))

// ═══ Состояние перетаскивания (drag-and-drop) ═══
const isDragging = ref(false)
const dragX = ref(0)
const dragY = ref(0)
let startX = 0
let startY = 0
let isVertical = false

function onTouchStart(event) {
  startX = event.touches[0].clientX
  startY = event.touches[0].clientY
  isDragging.value = true
  dragX.value = 0
  dragY.value = 0
  isVertical = false
}

function onTouchMove(event) {
  if (!isDragging.value) return

  const currentX = event.touches[0].clientX
  const currentY = event.touches[0].clientY
  const diffX = currentX - startX
  const diffY = currentY - startY

  if (Math.abs(diffX) > Math.abs(diffY)) {
    isVertical = false
    dragX.value = diffX
    event.preventDefault()
  } else {
    isVertical = true
    if (diffY > 0) {
      dragY.value = diffY
      event.preventDefault()
    }
  }
}

function onTouchEnd() {
  if (!isDragging.value) return
  isDragging.value = false

  const thresholdX = 50
  const thresholdY = 80

  if (!isVertical) {
    if (dragX.value < -thresholdX && props.index < props.items.length - 1) {
      emit('update:index', props.index + 1)
    } else if (dragX.value > thresholdX && props.index > 0) {
      emit('update:index', props.index - 1)
    }
  } else if (dragY.value > thresholdY) {
    emit('close')
  }

  dragX.value = 0
  dragY.value = 0
}

function nextMedia() {
  if (props.index < props.items.length - 1) emit('update:index', props.index + 1)
}

function prevMedia() {
  if (props.index > 0) emit('update:index', props.index - 1)
}

watch(() => props.index, async () => {
  await nextTick()

  const videos = rootEl.value?.querySelectorAll('.tg-modal-video') || []
  videos.forEach((video) => {
    if (video !== activeVideoRef.value) video.pause()
  })

  const active = activeVideoRef.value
  if (active) {
    active.muted = true
    try {
      await active.play()
    } catch {
      // Автовоспроизведение может быть заблокировано браузером — это нормально.
    }
  }
})

function handleKeydown(event) {
  if (event.key === 'Escape') {
    emit('close')
  } else if (event.key === 'ArrowRight') {
    nextMedia()
  } else if (event.key === 'ArrowLeft') {
    prevMedia()
  }
}

onMounted(() => {
  document.body.style.overflow = 'hidden'
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div
      ref="rootEl"
      class="tg-modal-overlay"
      :class="{ 'is-dragging': isDragging }"
      @click.self="emit('close')"
  >
    <div class="tg-modal-box" :style="{ transform: dragY > 0 ? `translateY(${dragY}px)` : '' }">
      <button class="tg-modal-close" @click="emit('close')" aria-label="Close">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12"/>
        </svg>
      </button>

      <div v-if="modalPost" class="tg-modal-content">
        <!-- Вьюпорт галереи с обработчиками свайпов -->
        <div
            class="tg-modal-media-viewport"
            :class="{ 'is-dragging': isDragging }"
            @touchstart="onTouchStart"
            @touchmove="onTouchMove"
            @touchend="onTouchEnd"
            @touchcancel="onTouchEnd"
        >
          <!-- Единый трек, который сдвигается как поезд -->
          <div
              class="tg-modal-media-track"
              :style="{ transform: `translateX(calc(-100% * ${index} + ${dragX}px))` }"
          >
            <div
                v-for="(item, idx) in items"
                :key="item.media.src + '-' + idx"
                class="tg-modal-media-slide"
            >
              <img
                  v-if="item.media.type === 'image'"
                  :src="item.media.src"
                  :alt="item.post.title"
                  class="tg-modal-img"
                  loading="lazy"
                  @error="$event.target.style.display='none'"
              />

              <!-- 🎥 Видео -->
              <video
                  v-else-if="item.media.type === 'video'"
                  :ref="el => { if (idx === index) activeVideoRef = el }"
                  :src="item.media.src"
                  :poster="item.media.poster"
                  controls
                  muted
                  playsinline
                  preload="auto"
                  class="tg-modal-video"
              />

              <div
                  v-else-if="item.media.type === 'video_stub'"
                  class="tg-modal-stub"
              >
                <img :src="item.media.poster" class="tg-modal-stub-bg"/>
                <div class="tg-modal-stub-content">
                  <h3 class="tg-modal-stub-title">{{ t('modalVideobig') }}</h3>
                  <a
                      :href="item.media.link"
                      target="_blank"
                      rel="noopener"
                      class="tg-modal-stub-btn"
                  >
                    {{ t('modalVideobigSee') }}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <!-- Кнопки навигации (скрыты на мобильных) -->
          <div class="tg-modal-nav d-none d-md-flex" v-if="items.length > 1">
            <button class="tg-nav-btn left" @click.stop="prevMedia" :disabled="index === 0">
              <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>
            <button class="tg-nav-btn right" @click.stop="nextMedia" :disabled="index === items.length - 1">
              <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                   stroke-linecap="round" stroke-linejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>

          <div v-if="items.length > 1" class="tg-modal-counter">
            {{ index + 1 }} / {{ items.length }}
          </div>
        </div>

        <!-- Инфо о посте -->
        <div class="tg-modal-info">
          <div class="tg-modal-header">
            <div class="tg-avatar-circle tg-avatar-sm">
              <img
                  v-if="channelAvatar"
                  :src="channelAvatar"
                  alt="channelAvatar"
                  class="tg-avatar-img"
              />
              <svg v-else viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                <path
                    d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.94 8.03-1.82 8.57c-.13.6-.5.75-.99.46l-2.78-2.04-1.34 1.29c-.15.15-.27.27-.56.27l.2-2.84 5.18-4.68c.22-.2-.05-.3-.35-.12L9.04 12.8l-2.75-.86c-.6-.19-.61-.6.12-.89l10.76-4.15c.5-.19.93.12.77.93z"/>
              </svg>
            </div>
            <div>
              <div class="fw-bold text-white">{{ modalPost.authorName || channel }}</div>
              <div class="tg-modal-date small text-secondary">{{ dateLabel }}</div>
            </div>
          </div>

          <TelegramQuote
              v-if="modalPost.quotedText"
              class="mb-2"
              :name="modalPost.quotedName"
              :text="modalPost.quotedText"
              @click="emit('quote', modalPost)"
          />

          <div class="tg-modal-text" v-html="textHtml"></div>

          <div class="tg-modal-footer">
            <a :href="modalPost.link" target="_blank" rel="noopener" class="tg-social-btn tg-btn-to-tg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="margin-right: 6px;">
                <path
                    d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.94 8.03-1.82 8.57c-.13.6-.5.75-.99.46l-2.78-2.04-1.34 1.29c-.15.15-.27.27-.56.27l.2-2.84 5.18-4.68c.22-.2-.05-.3-.35-.12L9.04 12.8l-2.75-.86c-.6-.19-.61-.6.12-.89l10.76-4.15c.5-.19.93.12.77.93z"/>
              </svg>
              {{ t('toPost') }}
            </a>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
