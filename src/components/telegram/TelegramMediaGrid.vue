<script setup>
import {computed} from 'vue'

const props = defineProps({
  media: {type: Array, required: true},
  alt: {type: String, default: ''},
})

const emit = defineEmits(['open'])

const gridClass = computed(() => mediaGridClass(props.media.length))

function mediaGridClass(count) {
  if (count <= 0) return ''
  if (count === 1) return 'tg-grid-1'
  if (count === 2) return 'tg-grid-2'
  if (count === 3) return 'tg-grid-3'
  if (count === 4) return 'tg-grid-4'
  if (count === 5) return 'tg-grid-5'
  if (count === 6) return 'tg-grid-6'
  if (count === 7) return 'tg-grid-7'
  if (count === 8) return 'tg-grid-8'
  if (count === 9) return 'tg-grid-9'
  return 'tg-grid-many'
}

function visibleMediaCount(count) {
  return count > 9 ? 9 : count
}

function isHiddenOverflow(count, index) {
  return count > 9 && index === 8
}
</script>

<template>
  <div
      v-if="media.length > 0"
      class="tg-media-grid"
      :class="gridClass"
  >
    <div
        v-for="(item, mIdx) in media"
        :key="mIdx"
        class="tg-media-item"
        role="button"
        tabindex="0"
        @click.stop="emit('open', mIdx)"
        @keydown.enter.prevent="emit('open', mIdx)"
        @keydown.space.prevent="emit('open', mIdx)"
    >
      <!-- 1. 🎥 Обычное видео (или ссылка содержит .mp4) -->
      <video
          v-if="item.type === 'video' || (item.src && item.src.includes('.mp4'))"
          :src="item.src"
          :poster="item.poster || item.src"
          class="tg-media-img"
          preload="metadata"
          muted
          playsinline
      ></video>

      <div
          v-else-if="item.type === 'video_stub'"
          class="tg-media-stub"
      >
        <img :src="item.poster" class="tg-media-img" loading="lazy"/>
        <div class="tg-play-overlay">
          <div class="tg-play-circle">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 30 30">
              <path
                  d="m20 4v2h2l.0010534-1.97483793c.7298783.05096843 1.0959232.17857229 1.4642152.37553699.4888888.26146063.8725717.6451435 1.1340323 1.13403238l.0922854.18482021c.2018093.43861897.3084137.9561578.3084137 2.12627615v14.3083444c0 1.3372781-.1392384 1.8222075-.4006991 2.3110964-.2614606.4888888-.6451435.8725717-1.1340323 1.1340323-.368292.1969647-.7343369.3245686-1.4642152.375537l-.0010534-1.9748379h-2v2h-10v-2h-2l-.00008693 1.9749054c-.73052165-.0509233-1.09672713-.1785528-1.46518163-.3756045-.48888888-.2614606-.87257175-.6451435-1.13403238-1.1340323l-.09228534-.1848203c-.18739436-.407289-.29269878-.8826263-.30678617-1.8853159l-.00162755-14.5493046c0-1.33727811.13923842-1.82220747.40069906-2.31109636.26146063-.48888888.6451435-.87257175 1.13403238-1.13403238.3684545-.19705162.73465998-.32468117 1.46518163-.37560443l.00008693 1.97490537h2v-2zm-10 16h-2v2h2zm12 0h-2v2h2zm-12-4h-2v2h2zm12 0h-2v2h2zm-12-4h-2v2h2zm12 0h-2v2h2zm-12-4h-2v2h2zm12 0h-2v2h2z"
                  fill="#fff"
                  fill-rule="evenodd"
              />
            </svg>
          </div>
        </div>
      </div>

      <!-- 3. 📺 Iframe (YouTube, Vimeo, Telegram embed) -->
      <iframe
          v-else-if="item.type === 'iframe'"
          :src="item.src"
          class="tg-media-iframe"
          frameborder="0"
          allow="autoplay; fullscreen"
      ></iframe>

      <!-- 4. 🖼 Обычная картинка (FALLBACK: должен быть самым последним!) -->
      <img
          v-else
          :src="item.poster || item.src"
          :alt="alt"
          class="tg-media-img"
          loading="lazy"
          @error="$event.target.style.display='none'"
      />

      <!-- ▶️ Оверлей play (только для реальных видео и iframe, у stub своя иконка внутри) -->
      <div
          v-if="item.type === 'video' || item.type === 'iframe' || (item.src && item.src.includes('.mp4'))"
          class="tg-play-overlay"
      >
        <div class="tg-play-circle">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff">
            <path d="M8 5v14l11-7z"/>
          </svg>
        </div>
      </div>

      <!-- Счётчик "+N" -->
      <div v-if="isHiddenOverflow(media.length, mIdx)" class="tg-media-more">
        +{{ media.length - visibleMediaCount(media.length) }}
      </div>
    </div>
  </div>
</template>
