<script setup>
import {onBeforeUnmount, onMounted, ref} from 'vue'

const props = defineProps({
  src: {type: String, required: true},
  width: {type: Number, default: 0},
  height: {type: Number, default: 0},
  label: {type: String, required: true},
})

const emit = defineEmits(['open'])

const root = ref(null)
const videoEl = ref(null)
const near = ref(false)
let observer = null

// Превью грузится только когда плитка подходит к экрану
onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') {
    near.value = true
    return
  }

  observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return
    near.value = true
    observer?.disconnect()
    observer = null
  }, {rootMargin: '400px 0px'})

  observer.observe(root.value)
})

onBeforeUnmount(() => observer?.disconnect())

// После загрузки метаданных переходим на кадр чуть дальше начала,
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
      :style="aspectStyle()"
      :aria-label="label"
      @click="emit('open')"
  >
    <video
        v-if="near"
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
}
</style>
