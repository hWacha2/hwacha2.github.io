<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const t = inject('t')
const isMobile = inject('isMobile', ref(false))
const route = useRoute()

const SCROLL_THRESHOLD = 520

const visible = ref(false)
// На мобильной главной всего несколько экранов-секций — там кнопка лишняя.
const show = computed(() => visible.value && !(isMobile.value && route.path === '/'))
// null — скроллится окно, иначе конкретный контейнер (.page-scroller и т.п.)
let activeScroller = null
let rafId = 0

function isScrollablePageElement(target) {
  return target instanceof Element
      && target.matches('.page-scroller, .mobile-swiper-wrapper')
      && target.scrollHeight > target.clientHeight + 4
}

function readScroll(target) {
  if (target && isScrollablePageElement(target)) {
    return {top: target.scrollTop, scroller: target}
  }
  if (target instanceof Element && !target.matches('html, body') && target !== document.documentElement) {
    return null
  }
  const root = document.scrollingElement || document.documentElement
  return {top: window.scrollY || root.scrollTop, scroller: null}
}

function update(target) {
  const info = readScroll(target)
  if (!info) return
  activeScroller = info.scroller
  visible.value = info.top > SCROLL_THRESHOLD
}

function onScroll(event) {
  const target = event.target
  if (target instanceof Element && target.matches('.archive-tabs-scroll')) return
  if (rafId) cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    rafId = 0
    update(target)
  })
}

function scrollToTop() {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const behavior = reduceMotion ? 'auto' : 'smooth'
  if (activeScroller && document.contains(activeScroller)) {
    activeScroller.scrollTo({top: 0, behavior})
  } else {
    window.scrollTo({top: 0, behavior})
  }
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, {capture: true, passive: true})
  update(null)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll, {capture: true})
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<template>
  <Transition name="back-to-top">
    <button
        v-if="show"
        type="button"
        class="back-to-top"
        :aria-label="t('backToTop')"
        :title="t('backToTop')"
        @click="scrollToTop"
    >
      <svg
          class="back-to-top-icon"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
      >
        <path d="M12 19V5"/>
        <path d="M6 11l6-6 6 6"/>
      </svg>
    </button>
  </Transition>
</template>

<style scoped>
.back-to-top {
  position: fixed;
  right: max(20px, env(safe-area-inset-right));
  bottom: max(20px, env(safe-area-inset-bottom));
  z-index: 900;
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(20, 25, 35, 0.86);
  color: #e9eef8;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  cursor: pointer;
  transition: background-color 0.16s ease,
  border-color 0.16s ease,
  color 0.16s ease,
  transform 0.16s ease;
}

.back-to-top-icon {
  position: relative;
  z-index: 1;
  transition: transform 0.18s ease;
}

@media (hover: hover) {
  .back-to-top:hover {
    background: rgba(28, 35, 48, 0.96);
    border-color: rgba(255, 255, 255, 0.28);
  }

  .back-to-top:hover .back-to-top-icon {
    transform: translateY(-2px);
  }
}

.back-to-top:active {
  transform: scale(0.94);
}

.back-to-top:focus-visible {
  outline: 2px solid #2AABEE;
  outline-offset: 3px;
}

.back-to-top-enter-active,
.back-to-top-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.back-to-top-enter-from,
.back-to-top-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.92);
}

@media (max-width: 576px) {
  .back-to-top {
    right: max(14px, env(safe-area-inset-right));
    bottom: max(14px, env(safe-area-inset-bottom));
    width: 46px;
    height: 46px;
  }

  .back-to-top-icon {
    width: 16px;
    height: 16px;
  }
}
</style>
