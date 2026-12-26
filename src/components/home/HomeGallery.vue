<script setup>
import {computed, inject, onBeforeUnmount, onMounted, ref} from 'vue'
import GalleryItem from '../GalleryItem.vue'

const props = defineProps({
  arts: {type: Array, required: true}
})

const t = inject('t')
const isMobile = inject('isMobile')

// Ширина контейнера нужна, чтобы подобрать ряды: все арты в ряду получают
// одинаковую высоту, а ширину — пропорционально своей пропорции.
// Так горизонтальные работы становятся крупнее и ряд целиком заполняет ширину.
const galleryRef = ref(null)
const galleryWidth = ref(0)
let resizeObserver = null

function measureWidth() {
  const width = galleryRef.value?.clientWidth || 0
  if (width > 0) galleryWidth.value = width
}

onMounted(() => {
  measureWidth()
  if (typeof ResizeObserver !== 'undefined' && galleryRef.value) {
    resizeObserver = new ResizeObserver(measureWidth)
    resizeObserver.observe(galleryRef.value)
  } else {
    window.addEventListener('resize', measureWidth, {passive: true})
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  window.removeEventListener('resize', measureWidth)
})

const layout = computed(() => {
  const width = galleryWidth.value
  if (!width) return {gap: 16, rows: []}

  const gap = width < 576 ? 12 : 16
  const items = props.arts.map((art) => ({
    art,
    aspect: art.width && art.height ? art.width / art.height : 1,
  }))
  if (!items.length) return {gap, rows: []}

  const maxColumns = width < 576 ? 2 : (items.length > 6 ? 4 : 3)
  // К какому размеру по высоте стремимся: достаточно крупные, но не огромные ряды
  const targetHeight = Math.min(380, Math.max(170, width * 0.55))

  const rowHeight = (start, count) => {
    const sum = items
      .slice(start, start + count)
      .reduce((total, item) => total + item.aspect, 0)
    return (width - gap * (count - 1)) / sum
  }

  // Подбираем разбиение на ряды динамикой, а не жадно: иначе в конце может
  // остаться один вертикальный арт, который растянется на всю ширину и станет
  // огромным (height в разы больше остальных).
  const costs = new Array(items.length + 1).fill(Infinity)
  const counts = new Array(items.length + 1).fill(1)
  costs[0] = 0

  for (let end = 1; end <= items.length; end += 1) {
    const limit = Math.min(maxColumns, end)
    for (let count = 1; count <= limit; count += 1) {
      const start = end - count
      const height = rowHeight(start, count)
      const diff = height - targetHeight
      let cost = diff * diff
      // Дополнительно сильно штрафуем слишком высокие ряды (одиночный портрет)
      const tooTall = height - width * 1.15
      if (tooTall > 0) cost += tooTall * tooTall * 10
      const total = costs[start] + cost
      if (total < costs[end]) {
        costs[end] = total
        counts[end] = count
      }
    }
  }

  const rows = []
  let end = items.length
  while (end > 0) {
    const count = counts[end]
    const start = end - count
    rows.unshift({height: rowHeight(start, count), items: items.slice(start, end)})
    end = start
  }

  return {gap, rows}
})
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

  <!-- Галерея рядами равной высоты -->
  <div ref="galleryRef" class="masonry-gallery" :style="{ '--gallery-gap': `${layout.gap}px` }">
    <div
        v-for="(row, rowIndex) in layout.rows"
        :key="rowIndex"
        class="gallery-row"
        :style="{ height: `${row.height}px` }"
    >
      <GalleryItem
          v-for="item in row.items"
          :key="item.art.full"
          :thumb="item.art.thumb"
          :full="item.art.full"
          :style="{ flexGrow: item.aspect }"
      />
    </div>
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

/* ═══ Галерея рядами ═══ */
.masonry-gallery {
  display: flex;
  flex-direction: column;
  gap: var(--gallery-gap, 16px);
}

.gallery-row {
  display: flex;
  align-items: stretch;
  gap: var(--gallery-gap, 16px);
  width: 100%;
}

.gallery-row :deep(.masonry-item) {
  flex: 0 0 0;
  min-width: 0;
  height: 100%;
  margin: 0;
}

@media (max-width: 576px) {
  h2.h3 {
    font-size: 1.1rem;
  }
}
</style>
