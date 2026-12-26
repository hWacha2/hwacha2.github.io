<template>
  <div
    class="modal fade"
    id="galleryModal"
    tabindex="-1"
    aria-hidden="true"
    :aria-label="t('galleryModalLabel')"
    role="dialog"
    ref="modalRoot"
  >
    <div class="modal-dialog modal-dialog-centered modal-fullscreen">
      <div class="modal-content gallery-modal-content" :style="contentStyle">
        <div class="modal-header border-0 gallery-modal-header">
          <span v-if="total > 1" class="gallery-modal-counter">{{ currentIndex + 1 }} / {{ total }}</span>
          <button type="button" class="btn-close btn-close-white ms-auto" data-bs-dismiss="modal" :aria-label="t('closeModal')"></button>
        </div>
        <div class="modal-body p-0 d-flex justify-content-center align-items-center">
          <!-- Картинка или видео -->
          <img
            v-if="currentImage"
            :src="currentImage"
            :alt="t('artAlt')"
            class="gallery-modal-img"
            :class="{ 'is-loading': imageLoading }"
            :style="mediaStyle"
            @load="onImageLoad"
            @error="onImageError"
          />
          <!-- Индикатор загрузки: виден сразу после клика по стрелке -->
          <span
            v-if="currentImage && imageLoading"
            class="gallery-modal-spinner"
            role="status"
            :aria-label="t('galleryLoading')"
          ></span>
          <video
            v-else-if="currentVideo"
            ref="videoEl"
            class="gallery-modal-video"
            :src="currentVideo.src"
            :aria-label="currentVideo.title || t('archiveVideos')"
            :style="mediaStyle"
            controls
            autoplay
            playsinline
            preload="metadata"
            @loadedmetadata="onVideoMetadata"
          ></video>

          <template v-if="total > 1">
            <button
              type="button"
              class="gallery-modal-nav gallery-modal-prev"
              :aria-label="t('galleryPrev')"
              @click="emit('prev')"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </button>
            <button
              type="button"
              class="gallery-modal-nav gallery-modal-next"
              :aria-label="t('galleryNext')"
              @click="emit('next')"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 6l6 6-6 6"/>
              </svg>
            </button>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const t = inject('t')

// Принимаем текущее медиа и данные для листания от родителя (App.vue)
const props = defineProps({
  currentImage: {
    type: String,
    default: ''
  },
  currentVideo: {
    type: Object,
    default: null
  },
  currentIndex: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    default: 1
  },
  items: {
    type: Array,
    default: () => []
  }
})
const emit = defineEmits(['prev', 'next'])

const modalRoot = ref(null)
const videoEl = ref(null)

// Плавная смена формы модалки: размеры считаем сами и даём CSS-переходу
// анимировать width/height у контейнера и самого медиа.
const imageSizeCache = new Map()
const imagePrefetch = new Map()
const intrinsic = ref(null)
const viewport = ref({
  width: typeof window !== 'undefined' ? window.innerWidth : 1280,
  height: typeof window !== 'undefined' ? window.innerHeight : 800,
})

watch(() => props.currentVideo, (video) => {
  if (!video) return
  intrinsic.value = video.width && video.height
    ? { width: video.width, height: video.height }
    : null
}, { immediate: true })

// Показываем спиннер, только если кадр грузится дольше короткой задержки.
// Иначе на быстром кэше он мелькал бы на долю секунды и раздражал.
const imageLoading = ref(false)
let spinnerTimer = null
const SPINNER_DELAY = 180

function clearSpinnerTimer() {
  if (spinnerTimer) {
    clearTimeout(spinnerTimer)
    spinnerTimer = null
  }
}

watch(() => props.currentImage, (src, oldSrc) => {
  clearSpinnerTimer()
  imageLoading.value = false
  if (!src) return
  const cached = imageSizeCache.get(src)
  if (cached) intrinsic.value = cached
  // если размера ещё нет — оставляем предыдущий, чтобы модалка не схлопывалась
  if (src !== oldSrc) {
    spinnerTimer = setTimeout(() => {
      spinnerTimer = null
      if (props.currentImage === src) imageLoading.value = true
    }, SPINNER_DELAY)
  }
}, { immediate: true })

// Заранее узнаём размеры соседних картинок, чтобы при листании
// модалка начинала плавно менять форму сразу, без ожидания загрузки
function prefetchImage(src) {
  if (!src || imageSizeCache.has(src) || imagePrefetch.has(src)) return
  const img = new Image()
  img.onload = () => {
    if (img.naturalWidth && img.naturalHeight) {
      const size = { width: img.naturalWidth, height: img.naturalHeight }
      imageSizeCache.set(src, size)
      if (props.currentImage === src) intrinsic.value = size
    }
    imagePrefetch.delete(src)
  }
  img.onerror = () => imagePrefetch.delete(src)
  imagePrefetch.set(src, img)
  img.src = src
}

watch([() => props.currentIndex, () => props.items, () => props.currentImage], () => {
  const list = props.items || []
  const total = list.length
  if (total < 2) return
  for (const delta of [1, -1]) {
    const item = list[(props.currentIndex + delta + total) % total]
    if (item?.type === 'image') prefetchImage(item.src)
  }
}, { immediate: true })

watch(() => props.currentVideo?.src, async (src, oldSrc) => {
  if (!src || src === oldSrc) return
  await nextTick()
  const video = videoEl.value
  if (!video) return
  video.load()
  video.play()?.catch(() => {})
})

function onImageLoad(event) {
  const img = event.target
  const src = props.currentImage
  if (!src || img.getAttribute('src') !== src || !img.naturalWidth || !img.naturalHeight) return
  const size = { width: img.naturalWidth, height: img.naturalHeight }
  imageSizeCache.set(src, size)
  intrinsic.value = size
  clearSpinnerTimer()
  imageLoading.value = false
}

function onImageError() {
  clearSpinnerTimer()
  imageLoading.value = false
}

function onVideoMetadata(event) {
  const video = event.target
  if (!video.videoWidth || !video.videoHeight) return
  if (!intrinsic.value) {
    intrinsic.value = { width: video.videoWidth, height: video.videoHeight }
  }
}

const maxMediaWidth = computed(() => Math.min(viewport.value.width * 0.9, viewport.value.width - 24))
const maxMediaHeight = computed(() => Math.max(120, viewport.value.height - 88))

const mediaSize = computed(() => {
  const size = intrinsic.value
  if (!size?.width || !size?.height) return null
  const scale = Math.min(1, maxMediaWidth.value / size.width, maxMediaHeight.value / size.height)
  return {
    width: Math.max(1, Math.floor(size.width * scale)),
    height: Math.max(1, Math.floor(size.height * scale)),
  }
})

const mediaStyle = computed(() => mediaSize.value
  ? { width: `${mediaSize.value.width}px`, height: `${mediaSize.value.height}px` }
  : null)

// 22px — паддинги и рамка контента, 58px — шапка с крестиком и отступами
const contentStyle = computed(() => mediaSize.value
  ? {
      width: `${mediaSize.value.width + 22}px`,
      height: `${mediaSize.value.height + 58}px`,
    }
  : null)

function updateViewport() {
  viewport.value = { width: window.innerWidth, height: window.innerHeight }
}

// Bootstrap держит фокус только на границах, а если фокус ушёл на body — Escape перестаёт работать.
// Поэтому ведём ловушку фокуса и Escape сами, на уровне документа.
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

const handleKeydown = (event) => {
  const modal = modalRoot.value
  if (!modal || !modal.classList.contains('show')) return

  if (event.key === 'Escape') {
    const closeBtn = modal.querySelector('[data-bs-dismiss="modal"]')
    if (closeBtn) {
      event.preventDefault()
      closeBtn.click()
    }
    return
  }

  if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && props.total > 1) {
    event.preventDefault()
    emit(event.key === 'ArrowLeft' ? 'prev' : 'next')
    return
  }

  if (event.key !== 'Tab') return

  const items = [...modal.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null)
  if (!items.length) return

  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement

  if (!modal.contains(active)) {
    event.preventDefault()
    first.focus()
  } else if (event.shiftKey && (active === first || active === modal)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

const handleHidden = () => videoEl.value?.pause()

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  modalRoot.value?.addEventListener('hidden.bs.modal', handleHidden)
  window.addEventListener('resize', updateViewport)
})
onUnmounted(() => {
  clearSpinnerTimer()
  document.removeEventListener('keydown', handleKeydown)
  modalRoot.value?.removeEventListener('hidden.bs.modal', handleHidden)
  window.removeEventListener('resize', updateViewport)
})
</script>

<style scoped>
/* ═══ Модалка галереи ═══ */
#galleryModal .modal-content {
  position: relative;
  padding: 10px;
  background: rgba(20, 25, 35, 0.90) !important;
  border: 1px solid rgba(255, 255, 255, 0.2) !important;
  border-radius: 16px !important;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
  height: min-content;
  width: min-content;
  max-width: calc(100vw - 16px);
  max-height: calc(100vh - 16px);
  max-height: calc(100dvh - 16px);
  display: flex;
  flex-direction: column;
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  transition: width 0.22s cubic-bezier(0.22, 0.61, 0.36, 1),
  height 0.22s cubic-bezier(0.22, 0.61, 0.36, 1);
}

#galleryModal .modal-dialog {
  justify-content: center;
  align-items: center;
}

#galleryModal .modal-header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  padding: 0 0 8px !important;
}

.gallery-modal-counter {
  margin-right: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: rgba(233, 238, 248, 0.55);
}

#galleryModal .modal-body {
  position: relative;
  padding: 0 !important;
  display: flex !important;
  justify-content: center;
  align-items: center;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  border-radius: 8px;
}

.gallery-modal-img,
.gallery-modal-video {
  max-width: min(90vw, calc(100vw - 24px));
  max-height: calc(100vh - 88px);
  max-height: calc(100dvh - 88px);
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 8px;
  display: block;
  transition: width 0.22s cubic-bezier(0.22, 0.61, 0.36, 1),
  height 0.22s cubic-bezier(0.22, 0.61, 0.36, 1),
  opacity 0.15s ease;
}

/* Старый кадр приглушаем, пока грузится новый */
.gallery-modal-img.is-loading {
  opacity: 0.4;
}

.gallery-modal-spinner {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 1;
  width: 30px;
  height: 30px;
  margin: -15px 0 0 -15px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-top-color: #e9eef8;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.4));
  pointer-events: none;
  animation: gallerySpin 0.7s linear infinite;
}

@keyframes gallerySpin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .gallery-modal-spinner {
    animation-duration: 1.8s;
  }
}

.gallery-modal-video {
  background: #000;
}

/* Стрелки листания — та же сдержанная стеклянная манера, что и у превью */
.gallery-modal-nav {
  position: absolute;
  top: 50%;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-top: -20px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(15, 20, 30, 0.48);
  color: #f3f6fc;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
  -webkit-backdrop-filter: blur(10px) saturate(130%);
  backdrop-filter: blur(10px) saturate(130%);
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
}

.gallery-modal-nav:active {
  transform: scale(0.94);
}

.gallery-modal-prev {
  left: 10px;
}

.gallery-modal-next {
  right: 10px;
}

/* Увеличиваем зону клика: незаметная область на всю высоту модалки
   и от края контейнера до самой стрелки */
.gallery-modal-nav::after {
  content: '';
  position: absolute;
  top: -100vh;
  bottom: -100vh;
}

.gallery-modal-prev::after {
  left: -10px;
  right: -24px;
}

.gallery-modal-next::after {
  left: -24px;
  right: -10px;
}

@media (hover: hover) {
  .gallery-modal-nav:hover {
    background: rgba(15, 20, 30, 0.68);
    border-color: rgba(255, 255, 255, 0.4);
  }
}

@media (max-width: 576px) {
  .gallery-modal-nav {
    width: 36px;
    height: 36px;
    margin-top: -18px;
  }

  .gallery-modal-prev {
    left: 8px;
  }

  .gallery-modal-next {
    right: 8px;
  }

  .gallery-modal-prev::after {
    left: -8px;
    right: -24px;
  }

  .gallery-modal-next::after {
    left: -24px;
    right: -8px;
  }
}

</style>
