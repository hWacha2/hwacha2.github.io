<script setup>
import {nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'

const props = defineProps({
  items: {type: Array, required: true},
  itemKey: {type: Function, default: null},
  gap: {type: Number, default: 16},
  rowHeight: {type: Number, default: 8},
})

const gridRef = ref(null)
const spans = ref({})
const ready = ref(false)
const fallback = ref(false)
let resizeObserver = null

function cellKey(item, index) {
  return props.itemKey ? props.itemKey(item, index) : index
}

function isComplete(next) {
  return props.items.every((_, index) => next[index] > 0)
}

function measureElement(element, next) {
  const index = Number(element.dataset.index)
  const height = element.getBoundingClientRect().height
  if (!Number.isFinite(index) || height <= 0) return false
  const span = Math.max(1, Math.ceil((height + props.gap) / props.rowHeight))
  if (next[index] === span) return false
  next[index] = span
  return true
}

function refreshMeasurements() {
  const grid = gridRef.value
  if (!grid) return
  const next = {}
  let changed = false
  grid.querySelectorAll('[data-index]').forEach((element) => {
    if (measureElement(element, next)) changed = true
  })
  // Сохраняем уже измеренные ячейки, чтобы не было схлопывания при сортировке
  for (const [key, value] of Object.entries(spans.value)) {
    if (next[key] === undefined) next[key] = value
  }
  if (changed || !ready.value) {
    spans.value = next
    ready.value = isComplete(next)
  }
}

function observeCells() {
  resizeObserver?.disconnect()
  const grid = gridRef.value
  if (!grid) return

  if (typeof ResizeObserver === 'undefined') {
    fallback.value = true
    ready.value = true
    return
  }

  resizeObserver = new ResizeObserver((entries) => {
    const next = {...spans.value}
    let changed = false
    for (const entry of entries) {
      if (measureElement(entry.target, next)) changed = true
    }
    if (changed || !ready.value) {
      spans.value = next
      ready.value = isComplete(next)
    }
  })

  grid.querySelectorAll('[data-index]').forEach((element) => {
    resizeObserver.observe(element)
  })
}

function observe() {
  nextTick(observeCells)
}

// При сортировке/смене состава не сбрасываем измеренные высоты,
// чтобы сетка не мигала — новые размеры придут от ResizeObserver.
watch(() => props.items, observe, {flush: 'post'})

onMounted(observe)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<template>
  <div
      ref="gridRef"
      class="archive-masonry"
      :class="{
        'is-ready': ready,
        'is-fallback': fallback,
      }"
      :style="{ '--masonry-row': `${rowHeight}px` }"
  >
    <div
        v-for="(item, index) in items"
        :key="cellKey(item, index)"
        class="archive-masonry-cell"
        :data-index="index"
        :style="!fallback && spans[index] ? { gridRowEnd: `span ${spans[index]}` } : undefined"
    >
      <slot :item="item" :index="index" />
    </div>
  </div>
</template>

<style scoped>
/* Grid-мозаика: ячейки ставятся по порядку слева направо, затем вниз,
   как в Pinterest, а высота регулируется числом строк сетки. */
.archive-masonry {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
  grid-auto-rows: var(--masonry-row, 8px);
  grid-auto-flow: row dense;
  align-items: start;
}

.archive-masonry-cell {
  min-width: 0;
  align-self: start;
}

.archive-masonry:not(.is-ready):not(.is-fallback) .archive-masonry-cell {
  visibility: hidden;
}

/* Фолбэк для окружений без ResizeObserver */
.archive-masonry.is-fallback {
  display: block;
  column-count: 2;
  column-gap: 16px;
}

.archive-masonry.is-fallback .archive-masonry-cell {
  break-inside: avoid;
  margin-bottom: 16px;
}

@media (min-width: 576px) {
  .archive-masonry {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .archive-masonry.is-fallback {
    column-count: 3;
  }
}

@media (min-width: 900px) {
  .archive-masonry {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .archive-masonry.is-fallback {
    column-count: 4;
  }
}

@media (max-width: 576px) {
  .archive-masonry {
    column-gap: 12px;
  }

  .archive-masonry.is-fallback {
    column-gap: 12px;
  }
}
</style>
