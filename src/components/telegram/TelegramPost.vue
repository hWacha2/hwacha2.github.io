<script setup>
import {computed, inject, ref, watch} from 'vue'
import TelegramMediaGrid from './TelegramMediaGrid.vue'
import TelegramQuote from './TelegramQuote.vue'
import {formatFullDate, formatTime, formatViews, linkify} from './text'

const props = defineProps({
  post: {type: Object, required: true},
  channelAvatar: {type: String, default: ''},
  channel: {type: String, required: true},
  highlighted: {type: Boolean, default: false},
  isLast: {type: Boolean, default: false},
})

const emit = defineEmits(['open-media', 'quote'])

const t = inject('t', (key) => key)
const currentLang = inject('currentLang', ref('ru'))

const avatarBroken = ref(false)
watch(() => props.channelAvatar, () => {
  avatarBroken.value = false
})

const locale = computed(() => currentLang.value === 'en' ? 'en-GB' : 'ru-RU')
const textHtml = computed(() => linkify(props.post.fullText))
const timeLabel = computed(() => formatTime(props.post.iso, locale.value))
const fullDate = computed(() => formatFullDate(props.post.iso, locale.value))

function pollBarWidth(option) {
  return /^\d+(\.\d+)?%$/.test(option.percent) ? option.percent : '0%'
}
</script>

<template>
  <article
      class="tg-msg tg-msg--incoming"
      :class="{ 'tg-msg--highlight': highlighted }"
      :data-post-id="post.id"
  >
    <div class="tg-msg-bubble">
      <!-- Аватар канала -->
      <div class="tg-msg-avatar">
        <div class="tg-avatar-circle">
          <img
              v-if="channelAvatar && !avatarBroken"
              :src="channelAvatar"
              :alt="post.authorName"
              class="tg-avatar-img"
              @error="avatarBroken = true"
          />
          <svg v-else viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
            <path
                d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.94 8.03-1.82 8.57c-.13.6-.5.75-.99.46l-2.78-2.04-1.34 1.29c-.15.15-.27.27-.56.27l.2-2.84 5.18-4.68c.22-.2-.05-.3-.35-.12L9.04 12.8l-2.75-.86c-.6-.19-.61-.6.12-.89l10.76-4.15c.5-.19.93.12.77.93z"/>
          </svg>
        </div>
      </div>

      <div class="tg-msg-body">
        <!-- Заголовок канала -->
        <div class="tg-msg-header">
          <a
              :href="post.authorLink || `https://t.me/${channel}`"
              target="_blank"
              rel="noopener"
              class="tg-channel-name"
              @click.stop
          >
            {{ post.authorName || channel }}
          </a>
          <span v-if="post.translated" class="tg-translated-badge" :title="t('autoTranslated')">
            {{ t('autoBadge') }}
          </span>
        </div>

        <!-- Цитата (reply) -->
        <TelegramQuote
            v-if="post.quotedText"
            :name="post.quotedName"
            :text="post.quotedText"
            @click="emit('quote', post)"
        />

        <!-- Медиа: сетка картинок и видео -->
        <TelegramMediaGrid
            v-if="post.media && post.media.length"
            :media="post.media"
            :alt="post.title"
            @open="(mediaIndex) => emit('open-media', post, mediaIndex)"
        />

        <!-- Текст сообщения -->
        <div
            v-if="post.fullText"
            class="tg-msg-text"
            :class="{ 'has-media': post.media && post.media.length > 0 }"
            v-html="textHtml"
        ></div>

        <!-- Опрос -->
        <div v-if="post.poll" class="tg-poll">
          <div v-if="post.poll.question" class="tg-poll-question">{{ post.poll.question }}</div>
          <div v-if="post.poll.type" class="tg-poll-type">{{ post.poll.type }}</div>

          <div class="tg-poll-options">
            <div
                v-for="(option, index) in post.poll.options"
                :key="index"
                class="tg-poll-option"
            >
              <span class="tg-poll-bar" :style="{ width: pollBarWidth(option) }"></span>
              <span class="tg-poll-percent">{{ option.percent }}</span>
              <span class="tg-poll-option-text">{{ option.text }}</span>
            </div>
          </div>

          <a :href="post.link" target="_blank" rel="noopener" class="tg-poll-link">
            {{ t('tgVote') }}
          </a>
        </div>

        <!-- Мета: время + просмотры -->
        <div class="tg-msg-meta">
          <span v-if="post.views" class="tg-meta-views">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
            {{ formatViews(post.views) }}
          </span>
          <time class="tg-meta-time" :datetime="post.iso" :title="fullDate">{{ timeLabel }}</time>
          <svg
              v-if="isLast"
              class="tg-check-mark"
              width="14"
              height="10"
              viewBox="0 0 16 11"
              fill="currentColor"
          >
            <path
                d="M11.071.653a.75.75 0 0 1 .082 1.052l-6.6 7.921-.56-.002L.653 5.93a.75.75 0 1 1 1.145-.94l2.73 3.337 6.057-7.27a.75.75 0 0 1 1.086-.404z"/>
            <path
                d="M14.071.653a.75.75 0 0 1 .082 1.052l-6.6 7.921-.56-.002-.8-.96.94-1.128 6.057-7.27a.75.75 0 0 1 1.086-.404z"/>
          </svg>
        </div>
      </div>
    </div>
  </article>
</template>
