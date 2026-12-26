<script setup>
import {computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch} from 'vue'

const props = defineProps({
  modelValue: {type: String, default: ''},
  options: {type: Array, required: true},
  ariaLabel: {type: String, default: ''},
})

const emit = defineEmits(['update:modelValue'])

const uid = `archive-select-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const panelId = `${uid}-panel`

const rootRef = ref(null)
const triggerRef = ref(null)
const panelRef = ref(null)
const isOpen = ref(false)
const activeIndex = ref(0)
const panelStyle = ref({})
let ignoreNextClick = false

const flatOptions = computed(() => props.options.map((option, index) => ({...option, index})))
const optionGroups = computed(() => {
  const groups = []
  for (const option of flatOptions.value) {
    const label = option.group || ''
    let group = groups[groups.length - 1]
    if (!group || group.label !== label) {
      group = {label, options: []}
      groups.push(group)
    }
    group.options.push(option)
  }
  return groups
})

const selectedOption = computed(() => (
  flatOptions.value.find((option) => option.value === props.modelValue) || flatOptions.value[0] || null
))

function optionId(index) {
  return `${uid}-option-${index}`
}

function updatePosition() {
  const trigger = triggerRef.value
  if (!trigger) return

  const rect = trigger.getBoundingClientRect()
  const margin = 12
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(280, Math.max(210, rect.width), vw - margin * 2)
  const left = Math.min(Math.max(margin, rect.right - width), vw - width - margin)

  const groupCount = optionGroups.value.filter((group) => group.label).length
  const estimatedHeight = Math.min(320, flatOptions.value.length * 44 + groupCount * 40 + 20)
  const openUp = rect.bottom + 6 + estimatedHeight > vh - margin
    && rect.top - 6 - estimatedHeight > margin

  const style = {width: `${width}px`, left: `${left}px`}
  if (openUp) style.bottom = `${vh - rect.top + 6}px`
  else style.top = `${rect.bottom + 6}px`
  panelStyle.value = style
}

function scrollActiveIntoView() {
  if (!isOpen.value) return
  document.getElementById(optionId(activeIndex.value))?.scrollIntoView({block: 'nearest'})
}

async function openDropdown() {
  if (!flatOptions.value.length) return
  const selectedIndex = flatOptions.value.findIndex((option) => option.value === props.modelValue)
  activeIndex.value = selectedIndex >= 0 ? selectedIndex : 0
  updatePosition()
  isOpen.value = true
  await nextTick()
  updatePosition()
  scrollActiveIntoView()
}

function closeDropdown(focusTrigger = false) {
  if (!isOpen.value) return
  isOpen.value = false
  if (focusTrigger) triggerRef.value?.focus()
}

function toggleDropdown() {
  if (ignoreNextClick) {
    ignoreNextClick = false
    return
  }
  if (isOpen.value) closeDropdown()
  else openDropdown()
}

function selectOption(option, returnFocus = false) {
  emit('update:modelValue', option.value)
  closeDropdown(returnFocus)
}

function moveActive(delta) {
  const total = flatOptions.value.length
  if (!total) return
  activeIndex.value = (activeIndex.value + delta + total) % total
  nextTick(scrollActiveIntoView)
}

function onTriggerKeydown(event) {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      if (!isOpen.value) openDropdown()
      else moveActive(1)
      break
    case 'ArrowUp':
      event.preventDefault()
      if (!isOpen.value) openDropdown()
      else moveActive(-1)
      break
    case 'Home':
      if (!isOpen.value) return
      event.preventDefault()
      activeIndex.value = 0
      nextTick(scrollActiveIntoView)
      break
    case 'End':
      if (!isOpen.value) return
      event.preventDefault()
      activeIndex.value = flatOptions.value.length - 1
      nextTick(scrollActiveIntoView)
      break
    case 'Enter':
    case ' ':
      if (!isOpen.value) return
      event.preventDefault()
      ignoreNextClick = true
      if (flatOptions.value[activeIndex.value]) {
        selectOption(flatOptions.value[activeIndex.value], true)
      }
      break
    case 'Escape':
      if (!isOpen.value) return
      event.preventDefault()
      event.stopPropagation()
      closeDropdown(true)
      break
    case 'Tab':
      if (isOpen.value) closeDropdown()
      break
  }
}

function onTriggerKeyup(event) {
  if (!ignoreNextClick || (event.key !== 'Enter' && event.key !== ' ')) return
  setTimeout(() => {
    ignoreNextClick = false
  }, 0)
}

function onDocumentPointerDown(event) {
  if (!isOpen.value) return
  const target = event.target
  if (rootRef.value?.contains(target) || panelRef.value?.contains(target)) return
  closeDropdown()
}

function onViewportChange(event) {
  if (!isOpen.value) return
  // Прокрутка списка внутри самой панели не должна её закрывать
  if (event?.type === 'scroll' && panelRef.value?.contains(event.target)) return
  closeDropdown()
}

watch(() => props.options, () => {
  if (isOpen.value) updatePosition()
})

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>

<template>
  <div ref="rootRef" class="archive-select">
    <button
        ref="triggerRef"
        type="button"
        class="archive-select-trigger"
        :class="{'is-open': isOpen}"
        aria-haspopup="listbox"
        :aria-expanded="isOpen"
        :aria-controls="panelId"
        :aria-activedescendant="isOpen ? optionId(activeIndex) : undefined"
        :aria-label="ariaLabel"
        @click="toggleDropdown"
        @keydown="onTriggerKeydown"
        @keyup="onTriggerKeyup"
    >
      <span class="archive-select-value">{{ selectedOption?.label || '' }}</span>
      <svg class="archive-select-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5"
              stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>

    <Teleport to="body">
      <Transition name="archive-select-pop">
        <div
            v-if="isOpen"
            :id="panelId"
            ref="panelRef"
            class="archive-select-panel"
            :style="panelStyle"
            role="listbox"
            :aria-label="ariaLabel"
        >
          <template v-for="(group, groupIndex) in optionGroups" :key="`${groupIndex}-${group.label}`">
            <div v-if="group.label" class="archive-select-group" role="presentation">{{ group.label }}</div>
            <button
                v-for="option in group.options"
                :id="optionId(option.index)"
                :key="option.value"
                type="button"
                class="archive-select-option"
                :class="{'is-active': activeIndex === option.index, 'is-selected': option.value === modelValue}"
                role="option"
                :aria-selected="option.value === modelValue"
                tabindex="-1"
                @pointerenter="activeIndex = option.index"
                @mousedown.prevent
                @click="selectOption(option)"
            >
              <span class="archive-select-option-main">
                <span
                    v-if="option.count !== undefined && option.count !== null"
                    class="archive-select-count"
                >{{ option.count }}</span>
                <span class="archive-select-option-label">{{ option.label }}</span>
              </span>
              <svg
                  v-if="option.value === modelValue"
                  class="archive-select-check"
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  aria-hidden="true"
              >
                <path d="M2.5 6.5 5 9l4.5-5.5" fill="none" stroke="currentColor" stroke-width="1.6"
                      stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
          </template>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.archive-select {
  position: relative;
  display: inline-flex;
  min-width: 0;
}

/* Триггер в духе кнопки меню навигации: тёмное стекло, мягкая рамка и тень */
.archive-select-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 170px;
  max-width: 220px;
  height: 38px;
  padding: 0 12px 0 16px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 12px;
  background: rgba(20, 25, 35, 0.90);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  //box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
  color: #e9eef8;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.archive-select-value {
  overflow: hidden;
  text-overflow: ellipsis;
}

.archive-select-chevron {
  flex: 0 0 auto;
  color: rgba(233, 238, 248, 0.72);
  transition: transform 0.2s ease, stroke 0.2s ease, color 0.2s ease;
}

.archive-select-trigger.is-open {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(25, 30, 40, 0.90);
}

.archive-select-trigger.is-open .archive-select-chevron {
  transform: rotate(180deg);
  color: #ffffff;
}

.archive-select-trigger:focus-visible {
  outline: 2px solid #2AABEE;
  outline-offset: 2px;
}

.archive-select-trigger:active {
  transform: scale(0.96);
}

@media (hover: hover) {
  .archive-select-trigger:hover {
    background: rgba(25, 30, 40, 0.90);
    border-color: rgba(255, 255, 255, 0.3);
    transform: translateY(-1px);
  }

  .archive-select-trigger:hover:active {
    transform: scale(0.96);
  }
}

/* Панель как у NavigationMenu: тёмное стекло, 18px скругление, общая тень */
.archive-select-panel {
  position: fixed;
  z-index: 2100;
  max-height: min(320px, calc(100vh - 24px));
  padding: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 18px;
  background: rgba(20, 25, 35, 0.90);
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}

.archive-select-panel::-webkit-scrollbar {
  width: 6px;
}

.archive-select-panel::-webkit-scrollbar-thumb {
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.18);
}

/* Заголовки групп — как подпись языка в меню */
.archive-select-group {
  margin: 6px 4px 4px;
  padding: 10px 12px 2px;
  border-top: 1px solid rgba(255, 255, 255, 0.22);
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(233, 238, 248, 0.5);
}

.archive-select-option-main {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.archive-select-count {
  flex: 0 0 auto;
  min-width: 2.2ch;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  color: rgba(233, 238, 248, 0.42);
  text-align: right;
}

.archive-select-option-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.archive-select-option.is-active .archive-select-count,
.archive-select-option.is-selected .archive-select-count {
  color: rgba(233, 238, 248, 0.7);
}

.archive-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 12px 16px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #e9eef8;
  font: inherit;
  font-size: 0.95rem;
  font-weight: 500;
  line-height: 1.2;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s ease;
}

.archive-select-option.is-active {
  background: rgba(255, 255, 255, 0.07);
  color: #ffffff;
  transform: translateX(4px);
}

.archive-select-option.is-selected {
  color: #ffffff;
}

.archive-select-option:active {
  transform: scale(0.98);
}

.archive-select-check {
  flex: 0 0 auto;
  color: #2AABEE;
}

@media (hover: hover) {
  .archive-select-option:hover {
    background: rgba(255, 255, 255, 0.07);
    color: #ffffff;
    transform: translateX(4px);
  }
}

/* Появление панели как у выпадающего меню */
.archive-select-pop-enter-active,
.archive-select-pop-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.archive-select-pop-enter-from,
.archive-select-pop-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.95);
  transform-origin: top right;
}
</style>
