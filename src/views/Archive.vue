<script setup>
import {computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {archiveTabs, localizeItems} from '../data/archive'
import {formatTagLabel} from '../data/archiveTags'
import GithubTitle from '../components/GithubTitle.vue'
import ModTile from '../components/ModTile.vue'
import ArchiveSelect from '../components/ArchiveSelect.vue'
import ArchiveMasonry from '../components/ArchiveMasonry.vue'
import ArchiveVideoTile from '../components/ArchiveVideoTile.vue'

const t = inject('t')
const currentLang = inject('currentLang', ref('ru'))
const openGalleryModal = inject('openGalleryModal')
const openVideoModal = inject('openVideoModal', null)
const formatDate = inject('formatDate', (iso) => iso)

const tabIds = archiveTabs.map((tab) => tab.id)

function tabFromHash() {
  const id = window.location.hash.replace(/^#/, '')
  return tabIds.includes(id) ? id : ''
}

const active = ref(tabFromHash() || archiveTabs[0].id)

function applyHash() {
  const id = tabFromHash()
  active.value = id || archiveTabs[0].id
}

// Следим, «прилипли» ли вкладки к верху, чтобы включить им плотный фон и тень.
const tabsSentinel = ref(null)
const tabsStuck = ref(false)
let tabsObserver = null

onMounted(() => {
  window.addEventListener('hashchange', applyHash)
  if (typeof IntersectionObserver !== 'undefined' && tabsSentinel.value) {
    tabsObserver = new IntersectionObserver(([entry]) => {
      tabsStuck.value = !entry.isIntersecting && entry.boundingClientRect.top < 0
    }, {threshold: 0})
    tabsObserver.observe(tabsSentinel.value)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', applyHash)
  tabsObserver?.disconnect()
  tabsObserver = null
})

const sortMode = ref('newest')
const selectedTag = ref('')

const sortSelectOptions = computed(() => [
  {value: 'newest', label: t('archiveSortNewest')},
  {value: 'oldest', label: t('archiveSortOldest')},
  {value: 'tag', label: t('archiveSortTag')},
])

// ru/en-версии одного мема показываются одной карточкой под текущий язык сайта.
const localizedTabs = computed(() => archiveTabs.map((tab) => (
  tab.layout === 'cards'
    ? tab
    : {...tab, items: localizeItems(tab.items || [], currentLang.value)}
)))

const activeTab = computed(() => localizedTabs.value.find((tab) => tab.id === active.value) || localizedTabs.value[0])

const tagSelectOptions = computed(() => {
  const items = activeTab.value?.items || []
  const typeTags = new Map()
  const tags = new Map()
  for (const item of items) {
    for (const tag of item.typeTags || []) typeTags.set(tag, (typeTags.get(tag) || 0) + 1)
    for (const tag of item.tags || []) tags.set(tag, (tags.get(tag) || 0) + 1)
  }

  const sortedEntries = (map) => [...map.entries()].sort((a, b) => (
    b[1] - a[1] || a[0].localeCompare(b[0], undefined, {sensitivity: 'base'})
  ))

  const options = [{value: '', label: t('archiveSortTagAny'), count: items.length}]
  if (typeTags.size) {
    const group = t('archiveTagGroupType')
    for (const [tag, count] of sortedEntries(typeTags)) {
      options.push({value: `type:${tag}`, label: formatTagLabel(tag), group, count})
    }
  }
  if (tags.size) {
    const group = t('archiveTagGroupTag')
    for (const [tag, count] of sortedEntries(tags)) {
      options.push({value: `tag:${tag}`, label: `#${formatTagLabel(tag)}`, group, count})
    }
  }
  return options
})

watch(active, () => {
  selectedTag.value = ''
})

watch(tagSelectOptions, (options) => {
  if (selectedTag.value && !options.some((option) => option.value === selectedTag.value)) {
    selectedTag.value = ''
  }
})

function itemName(item) {
  return String(item.file || item.full || item.src || '')
}

function compareNames(a, b) {
  return itemName(a).localeCompare(itemName(b), undefined, {numeric: true, sensitivity: 'base'})
}

function compareDates(a, b, direction) {
  if (a.date && b.date) return a.date.localeCompare(b.date) * direction
  if (a.date) return -1
  if (b.date) return 1
  return 0
}

function itemHasTag(item, selection) {
  const separator = selection.indexOf(':')
  if (separator < 0) return false
  const facet = selection.slice(0, separator)
  const tag = selection.slice(separator + 1)
  if (facet === 'type') return (item.typeTags || []).includes(tag)
  if (facet === 'tag') return (item.tags || []).includes(tag)
  return false
}

function primaryTag(item) {
  return item.tags?.[0] || item.typeTags?.[0] || ''
}

function sortItems(items, mode, tagSelection) {
  const list = [...items]

  if (mode === 'tag') {
    if (tagSelection) {
      return list.sort((a, b) => {
        const aHas = itemHasTag(a, tagSelection)
        const bHas = itemHasTag(b, tagSelection)
        if (aHas !== bHas) return aHas ? -1 : 1
        return compareDates(a, b, -1) || compareNames(a, b)
      })
    }
    return list.sort((a, b) => {
      const aTag = primaryTag(a)
      const bTag = primaryTag(b)
      if (aTag && bTag) {
        const order = aTag.localeCompare(bTag, undefined, {sensitivity: 'base'})
        if (order) return order
      } else if (aTag) {
        return -1
      } else if (bTag) {
        return 1
      }
      return compareDates(a, b, -1) || compareNames(a, b)
    })
  }

  const direction = mode === 'oldest' ? 1 : -1
  return list.sort((a, b) => compareDates(a, b, direction) || compareNames(a, b))
}

const sortedTabs = computed(() => localizedTabs.value.map((tab) => (
  tab.layout === 'cards'
    ? tab
    : {...tab, items: sortItems(tab.items, sortMode.value, selectedTag.value)}
)))

function selectTab(id) {
  active.value = id
  const hash = `#${id}`
  if (window.location.hash !== hash) {
    history.pushState(null, '', `${window.location.pathname}${window.location.search}${hash}`)
  }
  nextTick(() => {
    // Сначала подводим выбранную вкладку в горизонтальной ленте, затем —
    // если пользователь глубоко в галерее — показываем начало нового раздела.
    document.getElementById(`archive-tab-${id}`)?.scrollIntoView({block: 'nearest', inline: 'nearest'})
    const panel = document.getElementById(`archive-panel-${id}`)
    const tabs = document.querySelector('.archive-tabs')
    const stickyHeight = tabs?.offsetHeight || 0
    if (panel && panel.getBoundingClientRect().top < stickyHeight) {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      panel.scrollIntoView({block: 'start', behavior: reduceMotion ? 'auto' : 'smooth'})
    }
  })
}

function onTabKeydown(event, index) {
  const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
  if (!keys.includes(event.key)) return
  event.preventDefault()

  let next = index
  if (event.key === 'ArrowRight') next = (index + 1) % archiveTabs.length
  if (event.key === 'ArrowLeft') next = (index - 1 + archiveTabs.length) % archiveTabs.length
  if (event.key === 'Home') next = 0
  if (event.key === 'End') next = archiveTabs.length - 1

  selectTab(archiveTabs[next].id)
  document.getElementById(`archive-tab-${archiveTabs[next].id}`)?.focus()
}

function videoModalItem(item) {
  return {
    src: item.src,
    width: item.width,
    height: item.height,
    title: item.date ? formatDate(item.date) : t('archiveVideos'),
  }
}

function imageSources(items) {
  return items.flatMap((entry) => {
    if (entry.type !== 'image') return []
    return entry.frames?.length ? entry.frames.map((frame) => frame.full) : [entry.full]
  })
}

function openItem(item, tab, frameIndex = 0) {
  if (item.type === 'image' && openGalleryModal) {
    const images = imageSources(tab.items)
    const frame = item.frames?.[frameIndex] || item
    openGalleryModal(frame.full, images)
  }
  if (item.type === 'video' && openVideoModal) {
    const videos = tab.items.filter((entry) => entry.type === 'video').map(videoModalItem)
    openVideoModal(videoModalItem(item), videos)
  }
}

function masonryKey(item) {
  return item.full || item.src
}

const activeFrames = ref({})

// Столбиком объединяем только горизонтальные кадры 4:3 и шире (4:3, 3:2, 16:9…).
// Если кадры уже/выше 4:3 (вертикальные, квадратные, 5:4), показываем листалку
// (один кадр + миниатюры внизу), чтобы карточка не вытягивалась по высоте.
// Небольшой допуск 0.02 — для почти-4:3 файлов, обрезанных на пару пикселей.
const STACK_MIN_ASPECT = 4 / 3 - 0.02

function isSliderPair(item) {
  const frames = item.frames || []
  if (frames.length <= 1) return false
  const valid = frames.every((frame) => frame.width > 0 && frame.height > 0)
  if (!valid) return false
  const averageAspect = frames.reduce((sum, frame) => sum + frame.width / frame.height, 0) / frames.length
  return averageAspect < STACK_MIN_ASPECT
}

function activeFrameIndex(item) {
  const frames = item.frames || []
  const index = activeFrames.value[masonryKey(item)] ?? 0
  return index >= 0 && index < frames.length ? index : 0
}

function activeFrame(item) {
  return item.frames?.[activeFrameIndex(item)] || item
}

// Карточка-листалка всегда одной высоты: ориентацию берём у самого низкого
// кадра (меньше всего height / width), а более высокие в превью обрезаются
// через object-fit: cover — сетка не прыгает при переключении.
function sliderAspect(item) {
  const frames = (item.frames || []).filter((frame) => frame.width > 0 && frame.height > 0)
  if (!frames.length) return undefined
  const base = frames.reduce((lowest, frame) => (
    frame.height / frame.width < lowest.height / lowest.width ? frame : lowest
  ))
  return `${base.width} / ${base.height}`
}

function setActiveFrame(item, index) {
  activeFrames.value = {...activeFrames.value, [masonryKey(item)]: index}
}

function onThumbError(event, item) {
  const img = event?.target
  if (!img || !item.full || img.dataset.fallback) return
  img.dataset.fallback = '1'
  img.src = item.full
}

function itemCode(tab, index) {
  const letter = {arts: 'A', memes: 'M', videos: 'V', mods: 'P'}[tab.id] || 'X'
  return `${letter}-${String(index + 1).padStart(2, '0')}`
}

function itemDescription(item) {
  return item.description?.[currentLang.value] || item.description?.en || ''
}
</script>

<template>

  <div class="page-scroller">
    <main class="container archive-page " id="main-content" tabindex="-1">
      
      <header class="contglass archive-head">
        <div class="archive-head-main">
          <p class="archive-kicker">{{ t('archiveKicker') }}</p>
          <h1 class="archive-title">{{ t('archiveTitle') }}</h1>
          <p class="archive-note">{{ t('archiveNote') }}</p>
        </div>

        <dl class="archive-stats">
          <div v-for="tab in localizedTabs" :key="tab.id" class="archive-stat">
            <dt class="archive-stat-label">{{ t(tab.titleKey) }}</dt>
            <dd class="archive-stat-value">{{ String(tab.items.length).padStart(2, '0') }}</dd>
          </div>
        </dl>

        <span class="archive-ruler" aria-hidden="true"></span>
      </header>

      <div class="contglass archive-shell">
        <div ref="tabsSentinel" class="archive-tabs-sentinel" aria-hidden="true"></div>
        <nav class="archive-tabs" :class="{ 'is-stuck': tabsStuck }">
          <div class="archive-tabs-scroll" role="tablist" :aria-label="t('archiveTabsLabel')">
            <button
                v-for="(tab, index) in localizedTabs"
                :id="`archive-tab-${tab.id}`"
                :key="tab.id"
                type="button"
                role="tab"
                class="archive-tab"
                :class="{ 'is-active': active === tab.id }"
                :aria-selected="active === tab.id"
                :aria-controls="`archive-panel-${tab.id}`"
                :tabindex="active === tab.id ? 0 : -1"
                @click="selectTab(tab.id)"
                @keydown="onTabKeydown($event, index)"
            >
              <span>{{ t(tab.titleKey) }}</span>
              <!--<span class="archive-count">{{ String(tab.items.length).padStart(2, '0') }}</span>-->
            </button>
          </div>
        </nav>

        <section
            v-for="tab in sortedTabs"
            v-show="active === tab.id"
            :id="`archive-panel-${tab.id}`"
            :key="tab.id"
            class="archive-panel"
            role="tabpanel"
            :aria-labelledby="`archive-tab-${tab.id}`"
        >
          <div v-if="tab.items.length && tab.layout !== 'cards'" class="archive-toolbar">
            <div class="archive-sort">
              <span class="archive-sort-label">{{ t('archiveSortLabel') }}</span>
              <ArchiveSelect
                  v-model="sortMode"
                  :options="sortSelectOptions"
                  :aria-label="t('archiveSortLabel')"
              />
              <template v-if="sortMode === 'tag'">
                <span class="archive-sort-label">{{ t('archiveSortTagLabel') }}</span>
                <ArchiveSelect
                    v-model="selectedTag"
                    :options="tagSelectOptions"
                    :aria-label="t('archiveSortTagLabel')"
                />
              </template>
            </div>
          </div>

          <div v-if="tab.items.length && tab.layout === 'cards'" class="row g-3">
            <template v-for="item in tab.items" :key="item.link">
              <GithubTitle
                  v-if="item.kind === 'program'"
                  :title="item.title"
                  :img="item.img"
                  :link="item.link"
                  :uploaded="item.uploaded"
                  :description="itemDescription(item)"
              />
              <ModTile
                  v-else
                  :title="item.title"
                  :img="item.img"
                  :link="item.link"
                  :game="item.game"
                  :category="item.category"
                  :uploaded="item.uploaded"
                  :description="itemDescription(item)"
              />
            </template>
          </div>

          <ArchiveMasonry
              v-else-if="tab.items.length"
              :items="tab.items"
              :item-key="masonryKey"
          >
            <template #default="{ item, index }">
              <figure class="archive-item">
                <div
                    v-if="item.type === 'image' && item.frames?.length > 1 && isSliderPair(item)"
                    class="archive-frame archive-frame-slider"
                    :style="{ aspectRatio: sliderAspect(item) }"
                >
                  <button
                      type="button"
                      class="archive-slider-main"
                      :aria-label="`${item.title || t('openImage')} ${activeFrameIndex(item) + 1}/${item.frames.length}`"
                      @click="openItem(item, tab, activeFrameIndex(item))"
                  >
                    <img
                        :src="activeFrame(item).thumb"
                        :alt="item.title || t('artAlt')"
                        :width="activeFrame(item).width"
                        :height="activeFrame(item).height"
                        loading="lazy"
                        decoding="async"
                        @error="onThumbError($event, activeFrame(item))"
                    />
                  </button>
                  <div class="archive-slider-thumbs">
                    <button
                        v-for="(frame, frameIndex) in item.frames"
                        :key="frame.full"
                        type="button"
                        class="archive-slider-thumb"
                        :class="{ 'is-active': activeFrameIndex(item) === frameIndex }"
                        :aria-label="`${item.title || t('openImage')} ${frameIndex + 1}/${item.frames.length}`"
                        :aria-pressed="activeFrameIndex(item) === frameIndex"
                        @pointerenter="setActiveFrame(item, frameIndex)"
                        @focus="setActiveFrame(item, frameIndex)"
                        @click="setActiveFrame(item, frameIndex)"
                    >
                      <img
                          :src="frame.thumb"
                          alt=""
                          :width="frame.width"
                          :height="frame.height"
                          loading="lazy"
                          decoding="async"
                          @error="onThumbError($event, frame)"
                      />
                    </button>
                  </div>
                </div>

                <div
                    v-else-if="item.type === 'image' && item.frames?.length > 1"
                    class="archive-frame archive-frame-group"
                >
                  <button
                      v-for="(frame, frameIndex) in item.frames"
                      :key="frame.full"
                      type="button"
                      class="archive-frame-part"
                      :aria-label="`${item.title || t('openImage')} ${frameIndex + 1}/${item.frames.length}`"
                      @click="openItem(item, tab, frameIndex)"
                  >
                    <img
                        :src="frame.thumb"
                        :alt="item.title || t('artAlt')"
                        :width="frame.width"
                        :height="frame.height"
                        loading="lazy"
                        decoding="async"
                        @error="onThumbError($event, frame)"
                    />
                  </button>
                </div>

                <button
                    v-else-if="item.type === 'image'"
                    type="button"
                    class="archive-frame"
                    :aria-label="item.title || t('openImage')"
                    @click="openItem(item, tab)"
                >
                  <img
                      :src="item.thumb"
                      :alt="item.title || t('artAlt')"
                      :width="item.width"
                      :height="item.height"
                      loading="lazy"
                      decoding="async"
                      @error="onThumbError($event, item)"
                  />
                </button>

                <ArchiveVideoTile
                    v-else-if="item.type === 'video'"
                    :src="item.src"
                    :thumb="item.thumb"
                    :preview="item.preview"
                    :width="item.width"
                    :height="item.height"
                    :label="`${t('archivePlayVideo')} ${item.date ? formatDate(item.date) : ''}`.trim()"
                    @open="openItem(item, tab)"
                />

                <figcaption class="archive-caption">
                  <span class="archive-code">{{ item.date ? formatDate(item.date) : itemCode(tab, index) }}</span>
                  <span v-if="item.frames?.length > 1" class="archive-frames">
                    {{ t('archiveFramesCount', {count: item.frames.length}) }}
                  </span>
                  <span v-if="item.typeTags?.length || item.tags?.length" class="archive-tags">
                    <span
                        v-for="tag in item.typeTags"
                        :key="`type-${tag}`"
                        class="archive-tag archive-tag-type"
                    >{{ formatTagLabel(tag) }}</span>
                    <span
                        v-for="tag in item.tags"
                        :key="`tag-${tag}`"
                        class="archive-tag"
                    >#{{ formatTagLabel(tag) }}</span>
                  </span>
                  <span v-if="item.title" class="archive-item-title">{{ item.title }}</span>
                </figcaption>
              </figure>
            </template>
          </ArchiveMasonry>

          <div v-else class="archive-empty">
            <span class="archive-code" aria-hidden="true">—</span>
            <p>{{ t(tab.emptyKey) }}</p>
          </div>
        </section>
      </div>

    </main>
  </div>
</template>

<style scoped>
.archive-page {
  margin: 0 auto;
  padding: 20px 10px;
  color: #fff;
  font-family: inherit;

}

.archive-container {
  max-width: 1200px;
  padding-top: 72px;
}

@media (min-width: 769px) {
  .archive-container {
    padding-top: 16px;
  }
}

/* ═══ Шапка ═══ */
.archive-head {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px 40px;
  padding: 28px 28px 32px;
  margin-bottom: 20px;
}

.archive-head-main {
  min-width: 0;
}

.archive-kicker {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: rgba(233, 238, 248, 0.48);
}

.archive-title {
  margin: 10px 0 12px;
  font-size: clamp(2rem, 4vw, 3.25rem);
  font-weight: 600;
  line-height: 1.02;
  letter-spacing: -0.03em;
  color: #e9eef8;
}

.archive-note {
  margin: 0;
  max-width: 46ch;
  font-size: 0.95rem;
  line-height: 1.5;
  color: rgba(233, 238, 248, 0.64);
}

/* Счётчики как тихая картотечная ведомость */
.archive-stats {
  display: flex;
  align-items: flex-end;
  gap: 0;
  margin: 0;
  padding: 0 0 4px;
}

.archive-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 72px;
  padding: 0 20px;
  border-left: 1px solid rgba(255, 255, 255, 0.08);
}

.archive-stat:first-child {
  padding-left: 0;
  border-left: 0;
}

.archive-stat:last-child {
  padding-right: 0;
}

.archive-stat-label {
  font-size: 0.78rem;
  line-height: 1;
  color: rgba(233, 238, 248, 0.5);
}

.archive-stat-value {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 1.75rem;
  font-weight: 500;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: #e9eef8;
}

/* Линейка-разметка по нижнему краю шапки — деталь картотеки */
.archive-ruler {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 8px;
  background-image: repeating-linear-gradient(90deg, rgba(233, 238, 248, 0.34) 0 1px, transparent 1px 16px),
  repeating-linear-gradient(90deg, rgba(233, 238, 248, 0.5) 0 1px, transparent 1px 80px);
  background-repeat: no-repeat;
  background-size: 100% 4px, 100% 8px;
  background-position: left bottom;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
}

/* ═══ Вкладки ═══ */
/* .contglass обрезает содержимое по скруглению, а sticky внутри overflow: hidden
   не работает — поэтому оболочке архива разрешаем выпускать вкладки наружу. */
.archive-shell {
  overflow: visible;
}

.archive-tabs-sentinel {
  height: 1px;
  margin-bottom: -1px;
}

.archive-tabs {
  position: sticky;
  top: 0;
  z-index: 40;
  /* Справа остаётся место под фиксированную круглую кнопку меню */
  padding-right: 56px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 17px 17px 0 0;
  transition: box-shadow 0.18s ease, border-radius 0.18s ease;
}

/* Когда вкладки прилипли — плотный фон в тон контейнера, чтобы под ними
   не просвечивали арты, и мягкая тень снизу. */
.archive-tabs.is-stuck {
  border-radius: 17px 17px 0 0;
  background: rgb(25, 30, 40);
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.26);
}

.archive-tabs-scroll {
  display: flex;
  gap: 4px;
  padding: 12px 16px 0;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 12px, #000 calc(100% - 12px), transparent);
  mask-image: linear-gradient(90deg, transparent, #000 12px, #000 calc(100% - 12px), transparent);
}

.archive-tabs-scroll::-webkit-scrollbar {
  display: none;
}

.archive-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px 8px 0 0;
  background: transparent;
  color: rgba(233, 238, 248, 0.62);
  font: inherit;
  font-size: 0.95rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.archive-tab:hover {
  color: rgba(233, 238, 248, 0.86);
}

.archive-tab.is-active {
  color: #e9eef8;
  background: rgb(33, 38, 49);
}

.archive-tab.is-active::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 1px;
  height: 2px;
  background: #229ED9;
  border-radius: 1px;
}

.archive-count,
.archive-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.archive-count {
  color: rgba(233, 238, 248, 0.4);
}

.archive-tab.is-active .archive-count {
  color: rgba(233, 238, 248, 0.7);
}

/* ═══ Сетка работ ═══ */
.archive-panel {
  padding: 20px 24px 4px;
  scroll-margin-top: 56px;
}

.archive-toolbar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin: 0 0 14px;
}

.archive-sort {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  color: rgba(233, 238, 248, 0.5);
  font-size: 0.9rem;
  line-height: 1;
}

.archive-sort-label {
  white-space: nowrap;
}

.archive-item {
  min-width: 0;
  margin: 0;
}

.archive-frame {
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  overflow: hidden;
  cursor: zoom-in;
}

.archive-frame img {
  display: block;
  width: 100%;
  height: auto;
  transition: transform 0.18s ease;
}

/* Пара кадров в одной карточке: вертикальный стек с тонким разделителем */
.archive-frame-group {
  display: flex;
  flex-direction: column;
  gap: 1px;
  cursor: default;
  background: rgba(255, 255, 255, 0.08);
}

/* Вертикальные пары — листалка: один кадр и миниатюры-переключатели внизу */
.archive-frame-slider {
  position: relative;
  cursor: default;
  background: rgba(255, 255, 255, 0.03);
}

.archive-slider-main {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: zoom-in;
}

.archive-slider-main img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}

.archive-slider-thumbs {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  display: flex;
  justify-content: center;
  gap: 2px;
  pointer-events: none;
}

.archive-slider-thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 46px;
  padding: 4px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: rgba(8, 16, 25, 0.52);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  opacity: 0.72;
  cursor: pointer;
  pointer-events: auto;
  transition: opacity 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}

.archive-slider-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 4px;
  transition: none;
}

.archive-slider-thumb:hover,
.archive-slider-thumb.is-active {
  opacity: 1;
}

.archive-slider-thumb.is-active {
  border-color: #229ED9;
  background: rgba(8, 16, 25, 0.78);
}

.archive-slider-thumb:focus-visible {
  outline: 2px solid #229ED9;
  outline-offset: 2px;
}

.archive-frame-part {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: rgba(255, 255, 255, 0.03);
  cursor: zoom-in;
}

.archive-frame-part:focus-visible {
  outline: 2px solid #229ED9;
  outline-offset: -2px;
}

@media (hover: hover) {
  .archive-frame:not(.archive-frame-group):not(.archive-frame-slider):hover img,
  .archive-frame-part:hover img {
    transform: scale(1.02);
  }
}

.archive-caption {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin-top: 8px;
  min-height: 16px;
  color: rgba(233, 238, 248, 0.5);
  font-size: 12px;
  line-height: 1.3;
}

.archive-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}

.archive-tag {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.035);
  color: rgba(233, 238, 248, 0.58);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10px;
  line-height: 1;
  white-space: nowrap;
}

.archive-tag-type {
  color: #a8dcf7;
  border-color: rgba(42, 171, 238, 0.32);
  background: rgba(42, 171, 238, 0.1);
}

.archive-frames {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  color: rgba(233, 238, 248, 0.72);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10px;
  line-height: 1;
  white-space: nowrap;
}

.archive-item-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ═══ Пустая вкладка ═══ */
.archive-empty {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 48px 4px 52px;
  color: rgba(233, 238, 248, 0.56);
}

.archive-empty p {
  margin: 0;
  font-size: 0.95rem;
}

@media (max-width: 576px) {
  .archive-head {
    padding: 20px 20px 28px;
    gap: 20px;
  }

  .archive-title {
    margin: 8px 0 10px;
    font-size: clamp(1.875rem, 9vw, 2.5rem);
  }

  .archive-stats {
    width: 100%;
    justify-content: space-between;
    padding: 16px 0 0;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }

  .archive-stat {
    flex: 0 1 auto;
    min-width: 0;
    padding: 0 12px;
  }

  .archive-stat:first-child {
    padding-left: 0;
  }

  .archive-stat:last-child {
    padding-right: 0;
  }

  .archive-stat-label {
    font-size: 0.72rem;
    line-height: 1.2;
  }

  .archive-stat-value {
    font-size: 1.5rem;
  }

  .archive-tabs {
    padding-right: 48px;
  }

  .archive-tabs-scroll {
    padding: 8px 12px 0;
  }

  .archive-panel {
    padding: 16px 16px 0;
  }
}
</style>
