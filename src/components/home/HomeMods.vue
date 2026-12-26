<script setup>
import {inject} from 'vue'
import ModTile from '../ModTile.vue'
import GithubTitle from "../GithubTitle.vue";

defineProps({
  projects: {type: Array, required: true},
  mods: {type: Array, required: true}
})



const t = inject('t')
const currentLang = inject('currentLang')
const isMobile = inject('isMobile')
</script>

<template>
  <div class="d-flex justify-content-between align-items-center mb-3">
    <h2 :class="isMobile ? 'h3 mb-0' : 'h5 mb-0'">
      {{ t('modsTitle') }}
    </h2>

    <RouterLink to="/archive#mods" class="gallery-archive-link">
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

  <div class="row g-3">
     <GithubTitle
        v-for="project in projects"
        :key="project.link"
        :title="project.title"
        :img="project.img"
        :link="project.link"
        :uploaded="project.uploaded"

        :description="project.description[currentLang] || project.description.en"
    />

    <ModTile
        v-for="mod in mods"
        :key="mod.link"
        :title="mod.title"
        :img="mod.img"
        :link="mod.link"
        :game="mod.game"
        :category="mod.category"
        :uploaded="mod.uploaded"

        :description="mod.description[currentLang] || mod.description.en"
    />
  </div>
</template>

<style scoped>
@media (max-width: 576px) {
  h2.h3 {
    font-size: 1.1rem;
  }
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
</style>
