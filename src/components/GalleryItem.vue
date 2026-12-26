<script setup>
import { inject, defineProps } from 'vue'

const openModal = inject('openGalleryModal')
const t = inject('t')

const props = defineProps({
  thumb: { type: String, required: true },   // путь к превью WebP
  full: { type: String, required: true },    // путь к полной версии
  alt: { type: String, default: '' }         // описание для скринридеров
})

const handleClick = () => {
  if (openModal) {
    openModal(props.full)
  }
}
</script>

<template>
  <div class="masonry-item">
    <div
      class="card-glass gallery-item p-1"
      style="overflow: hidden;"
      @click="handleClick"
      @keydown.enter.prevent="handleClick"
      @keydown.space.prevent="handleClick"
      role="button"
      tabindex="0"
      :aria-label="t('openImage')"
    >
      <!-- ═══ ПРЕВЬЮ (WebP) ═══ -->
      <img
        :src="thumb"
        :alt="alt || t('artAlt')"
        class="gallery-img"
        loading="lazy"
        decoding="async"
      />
    </div>
  </div>
</template>

<style scoped>
.masonry-item {
  min-width: 0;
}

.card-glass {
  background: linear-gradient(210deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05));
  border: 1px solid rgba(255, 255, 255, 0.04);
  border-radius: 12px;
  padding: 1rem;
  font-size: 1rem;
}

/* ═══ Стили картинки ═══ */
.gallery-img {
  width: 100%;
  height: 100%;
  display: block;
  border-radius: 8px;
  object-fit: cover;

  /* Плавное появление */
  opacity: 0;
  animation: fadeIn 0.4s ease forwards;

  transition: transform .18s ease;
}

@keyframes fadeIn {
  to {
    opacity: 1;
  }
}

.gallery-item {
  height: 100%;
  cursor: zoom-in;
}

@media (hover: hover) {
  .gallery-item:hover .gallery-img {
    transform: scale(1.02);
  }
}

/* Клавиатурный фокус: виден, но не мешает мышке */
.gallery-item:focus-visible {
  outline: 2px solid #2AABEE;
  outline-offset: 3px;
}
</style>
