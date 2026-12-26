<script setup>
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'

const props = defineProps({
  src: {type: String, required: true},
  thumb: {type: String, default: ''},
  preview: {type: String, default: ''},
  width: {type: Number, default: 0},
  height: {type: Number, default: 0},
  label: {type: String, required: true},
})

const emit = defineEmits(['open'])

// WebM-превью только для устройств с мышью/ховером.
// На телефонах и планшетах остаётся лёгкий статичный WebP-кадр.
const hoverQuery = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(hover: hover) and (pointer: fine)')
  : null
const canHover = ref(hoverQuery ? hoverQuery.matches : false)
hoverQuery?.addEventListener?.('change', (event) => {
  canHover.value = event.matches
})

// Один запрос на WebM-превью за сессию: fetch -> blob -> object URL.
// Видео играет из памяти, поэтому цикл, перемотка и прокрутка туда-обратно
// не вызывают повторных сетевых запросов (даже если сервер отдаёт no-cache).
const previewBlobs = new Map()

function loadPreviewBlob(url) {
  let pending = previewBlobs.get(url)
  if (!pending) {
    pending = fetch(url, {cache: 'force-cache'})
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.blob()
      })
      .then((blob) => URL.createObjectURL(blob))
      .catch((error) => {
        previewBlobs.delete(url)
        throw error
      })
    previewBlobs.set(url, pending)
  }
  return pending
}

const root = ref(null)
const videoEl = ref(null)
const previewVideoEl = ref(null)
const near = ref(false)
const visible = ref(false)
const hovered = ref(false)
const previewSrc = ref('')
const previewFailed = ref(false)
const thumbFailed = ref(false)
let nearObserver = null
let visibleObserver = null
let loadToken = 0

// Превью (WebP/WebM) и оригинал грузятся только когда плитка подходит к экрану
onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') {
    near.value = true
    visible.value = true
    return
  }

  nearObserver = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return
    near.value = true
    nearObserver?.disconnect()
    nearObserver = null
  }, {rootMargin: '400px 0px'})

  nearObserver.observe(root.value)

  // Если плитку унесли прокруткой из-под курсора — ставим превью на паузу
  visibleObserver = new IntersectionObserver((entries) => {
    visible.value = entries.some((entry) => entry.isIntersecting)
  })
  visibleObserver.observe(root.value)
})

onBeforeUnmount(() => {
  nearObserver?.disconnect()
  visibleObserver?.disconnect()
  visibleObserver = null
})

watch(() => [props.src, props.thumb, props.preview], () => {
  previewFailed.value = false
  thumbFailed.value = false
})

const useWebm = computed(() => (
  canHover.value && Boolean(props.preview) && !previewFailed.value
))
const showThumb = computed(() => Boolean(props.thumb) && !thumbFailed.value)
const previewVisible = computed(() => (
  useWebm.value && Boolean(previewSrc.value) && (
    (hovered.value && visible.value) || !showThumb.value
  )
))

// Подгружаем WebM в память только при приближении плитки к экрану и только на ПК
watch(() => [near.value, useWebm.value, props.preview], ([isNear, webm, preview]) => {
  const token = ++loadToken
  if (!isNear || !webm || !preview) {
    previewSrc.value = ''
    return
  }

  previewSrc.value = ''
  loadPreviewBlob(preview)
    .then((url) => {
      if (token !== loadToken) return
      previewSrc.value = url
    })
    .catch(() => {
      if (token !== loadToken) return
      previewFailed.value = true
    })
}, {immediate: true})

function syncPlayback() {
  const video = previewVideoEl.value
  if (!video) return
  if (previewVisible.value) {
    video.play()?.catch(() => {})
  } else {
    video.pause()
    if (!hovered.value) {
      try {
        video.currentTime = 0
      } catch {
        // видео могло ещё не загрузить метаданные
      }
    }
  }
}

watch(
  () => [hovered.value, visible.value, previewSrc.value, useWebm.value, showThumb.value],
  syncPlayback,
  {flush: 'post'},
)

// Фолбэк на оригинал (если превью не сгенерировано/не загрузилось):
// после метаданных переходим на кадр чуть дальше начала,
// чтобы на превью не было пустого/чёрного первого кадра
function showPreviewFrame() {
  const video = videoEl.value
  if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return
  const target = Math.min(1, Math.max(0.1, video.duration * 0.1))
  try {
    video.currentTime = target
  } catch {
    // некоторых браузерах seek до загрузки данных просто откладывается
  }
}

function aspectStyle() {
  return props.width && props.height
    ? {aspectRatio: `${props.width} / ${props.height}`}
    : {aspectRatio: '16 / 9'}
}
</script>

<template>
  <button
      ref="root"
      type="button"
      class="archive-video-frame"
      :class="{ 'is-previewing': previewVisible }"
      :style="aspectStyle()"
      :aria-label="label"
      @click="emit('open')"
      @pointerenter="hovered = true"
      @pointerleave="hovered = false"
      @focus="hovered = true"
      @blur="hovered = false"
  >
    <img
        v-if="near && showThumb"
        :key="thumb"
        class="archive-video"
        :src="thumb"
        alt=""
        loading="lazy"
        decoding="async"
        @error="thumbFailed = true"
    />

    <!-- WebM лежит поверх WebP-кадра и проявляется только при ховере -->
    <video
        v-if="near && useWebm && previewSrc"
        :key="previewSrc"
        ref="previewVideoEl"
        class="archive-video archive-video-preview"
        :src="previewSrc"
        :poster="thumb || undefined"
        loop
        muted
        playsinline
        preload="auto"
        tabindex="-1"
        aria-hidden="true"
        @loadeddata="syncPlayback"
        @error="previewFailed = true"
    ></video>

    <video
        v-if="near && !useWebm && !showThumb"
        ref="videoEl"
        class="archive-video"
        :src="src"
        muted
        playsinline
        preload="metadata"
        tabindex="-1"
        aria-hidden="true"
        @loadedmetadata="showPreviewFrame"
    ></video>

    <span class="archive-play" aria-hidden="true">
      <svg width="17" height="17" viewBox="0 0 12 12">
        <path d="M3.48 2.99 8.52 5.51Q9.5 6 8.52 6.49L3.48 9.01Q2.5 9.5 2.5 8.4V3.6Q2.5 2.5 3.48 2.99Z"
              fill="currentColor"></path>
      </svg>
    </span>
  </button>
</template>

<style scoped>
.archive-video-frame {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  overflow: hidden;
  cursor: pointer;
}

.archive-video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: #05080c;
  pointer-events: none;
  transition: transform 0.18s ease;
}

.archive-video-preview {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.archive-video-frame.is-previewing .archive-video-preview {
  opacity: 1;
}

/* Сдержанная стеклянная кнопка: без неона и градиентных обводок */
.archive-play {
  position: absolute;
  left: 50%;
  top: 50%;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  color: #f3f6fc;
  background: rgba(15, 20, 30, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.24);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28);
  -webkit-backdrop-filter: blur(10px) saturate(130%);
  backdrop-filter: blur(10px) saturate(130%);
  transform: translate(-50%, -50%);
  transition: background-color 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
  pointer-events: none;
}

.archive-play svg {
  margin-left: 2px;
}

.archive-video-frame:active .archive-play {
  transform: translate(-50%, -50%) scale(0.96);
}

@media (max-width: 576px) {
  .archive-play {
    width: 44px;
    height: 44px;
  }

  .archive-play svg {
    width: 15px;
    height: 15px;
  }
}

@media (hover: hover) {
  .archive-video-frame:hover .archive-video {
    transform: scale(1.02);
  }

  .archive-video-frame:hover .archive-play {
    background: rgba(15, 20, 30, 0.58);
    border-color: rgba(255, 255, 255, 0.36);
    transform: translate(-50%, -50%) scale(1.04);
  }

  .archive-video-frame:hover:active .archive-play {
    transform: translate(-50%, -50%) scale(0.96);
  }
}
</style>
