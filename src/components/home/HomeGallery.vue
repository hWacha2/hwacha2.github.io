<script setup>
import {inject} from 'vue'
import GalleryItem from '../GalleryItem.vue'

defineProps({
  arts: {type: Array, required: true}
})

const t = inject('t')
const isMobile = inject('isMobile')
</script>

<template>
  <div class="gallery-head mb-3">
    <h2 :class="isMobile ? 'h3 mb-0' : 'h5 mb-0'">
      {{ t('galleryTitle') }}
    </h2>
    <!--<span class="gallery-rule" aria-hidden="true"></span>-->
    <RouterLink to="/archive#arts" class="gallery-archive-link">
      <span>{{ t('galleryArchiveLink') }}</span>
      <svg class="gallery-archive-icon" width="12" height="12" viewBox="0 0 12 12"
           aria-hidden="true">
        <path d="M2.1 2.4
           Q2.1 1.5 3.0 1.9
           L9.7 5.6
           Q10.6 6 9.7 6.4
           L3.0 10.1
           Q2.1 10.5 2.1 9.6
           Z"
              fill="currentColor"></path>
      </svg>
    </RouterLink>
  </div>

  <!-- Masonry галерея -->
  <div class="masonry-gallery">
    <GalleryItem
        v-for="art in arts"
        :key="art.full"
        :thumb="art.thumb"
        :full="art.full"
    />
  </div>
</template>

<style scoped>
.gallery-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.gallery-archive-link {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.2;
  color: rgba(233, 238, 248, 0.64);
  text-decoration: none;
  white-space: nowrap;
  transition: color 0.15s ease;
}

.gallery-archive-icon {
  flex-shrink: 0;
  transition: transform 0.15s ease;
}

@media (hover: hover) {
  .gallery-archive-link:hover {
    color: #e9eef8;
  }

  .gallery-archive-link:hover .gallery-archive-icon {
    transform: translateX(2px);
  }
}

/* ═══ Masonry галерея ═══ */
.masonry-gallery {
  column-count: 2;
  column-gap: 1rem;
}

@media (min-width: 576px) {
  .masonry-gallery {
    column-count: 3;
  }
}

@media (min-width: 768px) {
  .masonry-gallery {
    column-count: 4;
  }
}

@media (max-width: 576px) {
  h2.h3 {
    font-size: 1.1rem;
  }
}
</style>
