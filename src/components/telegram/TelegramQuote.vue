<script setup>
import {truncate} from './text'

defineProps({
  name: {type: String, default: ''},
  text: {type: String, default: ''},
  max: {type: Number, default: 80},
})

const emit = defineEmits(['click'])
</script>

<template>
  <div
      class="tg-msg-reply"
      role="button"
      tabindex="0"
      @click.stop="emit('click')"
      @keydown.enter.prevent="emit('click')"
      @keydown.space.prevent="emit('click')"
  >
    <div class="tg-reply-bar"></div>
    <div class="tg-reply-content">
      <div v-if="name" class="tg-reply-title">{{ name }}</div>
      <div class="tg-reply-text">{{ truncate(text, max) }}</div>
    </div>
  </div>
</template>
