<script setup>
import {inject, nextTick, onMounted, onUnmounted, ref} from 'vue'
import CommissionForm from './CommissionForm.vue'

const emit = defineEmits(['close'])
const t = inject('t')

const estimate = ref(null)

const dialog = ref(null)
const trigger = document.activeElement
let previousOverflow = ''
let previousPaddingRight = ''

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

function focusableItems() {
    if (!dialog.value) return []
    return [...dialog.value.querySelectorAll(FOCUSABLE)]
        .filter(element => element.offsetParent !== null && !element.disabled)
}

function handleKeydown(event) {
    if (event.key === 'Escape') {
        event.preventDefault()
        emit('close')
        return
    }

    if (event.key !== 'Tab') return

    const items = focusableItems()
    if (!items.length) return

    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement

    if (!dialog.value.contains(active)) {
        event.preventDefault()
        first.focus()
    } else if (event.shiftKey && (active === first || active === dialog.value)) {
        event.preventDefault()
        last.focus()
    } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
    }
}

onMounted(() => {
    document.addEventListener('keydown', handleKeydown)

    // Блокируем прокрутку страницы под модалкой, компенсируя ширину скроллбара
    previousOverflow = document.body.style.overflow
    previousPaddingRight = document.body.style.paddingRight
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = 'hidden'
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`

    nextTick(() => dialog.value?.focus())
})

onUnmounted(() => {
    document.removeEventListener('keydown', handleKeydown)
    document.body.style.overflow = previousOverflow
    document.body.style.paddingRight = previousPaddingRight

    if (trigger && trigger !== document.body && document.contains(trigger)) {
        trigger.focus()
    }
})
</script>

<template>
  <Teleport to="body">
    <div class="comm-modal-overlay" @mousedown.self="emit('close')">
      <div
          ref="dialog"
          class="comm-modal-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="comm-form-title"
          tabindex="-1"
      >
        <header class="comm-modal-head">
          <div class="comm-modal-heading">
            <h2 id="comm-form-title" class="comm-modal-title">{{ t('formTitle') }}</h2>
          </div>
          <button type="button" class="comm-modal-close" :aria-label="t('formClose')" @click="emit('close')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                 stroke-linecap="round">
              <path d="M18 6 6 18M6 6l12 12"></path>
            </svg>
          </button>
        </header>

        <div v-if="estimate" class="comm-modal-estimate">
          <div class="comm-modal-estimate-main">
            <span class="comm-modal-estimate-label">{{ t('formEstimate') }}</span>
            <span class="comm-modal-estimate-value">${{ estimate.total }}</span>
            <span class="comm-modal-estimate-note">{{ t('formEstimateNote') }}</span>
          </div>
          <details class="comm-modal-estimate-details">
            <summary>{{ t('formEstimateDetails') }}</summary>
            <ul>
              <li>{{ t('formBase') }} — ${{ estimate.base }}</li>
              <li v-for="part in estimate.parts" :key="part.id">
                {{ part.label }}<template v-if="part.count > 1"> ×{{ part.count }}</template> — +${{ part.sum }}
              </li>
            </ul>
          </details>
        </div>

        <div class="comm-modal-body">
          <CommissionForm @estimate="estimate = $event"/>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.comm-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1300;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(4, 8, 14, 0.72);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  animation: comm-overlay-in 0.18s ease-out;
}

.comm-modal-dialog {
  display: flex;
  flex-direction: column;
  width: min(720px, 100%);
  max-height: min(90dvh, 940px);
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: linear-gradient(210deg, rgba(25, 30, 40, 1), rgba(20, 25, 35, 1));
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
  color: #e9eef8;
  overflow: hidden;
  animation: comm-dialog-in 0.2s ease-out;
}

.comm-modal-dialog:focus {
  outline: none;
}

.comm-modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.15rem 1.35rem 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.comm-modal-heading {
  min-width: 0;
}

.comm-modal-title {
  margin: 0;
  font-size: var(--fs-lg);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
  color: #e9eef8;
}

.comm-modal-close {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(233, 238, 248, 0.72);
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .comm-modal-close:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.22);
    color: #fff;
  }
}

.comm-modal-close:active {
  transform: scale(0.96);
}

.comm-modal-close:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.75);
  outline-offset: 2px;
}

/* Итог закреплён под шапкой: не уезжает при прокрутке формы */
.comm-modal-estimate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.35rem 1rem;
  padding: 0.7rem 1.35rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.025);
}

.comm-modal-estimate-main {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.1rem 0.5rem;
  min-width: 0;
}

.comm-modal-estimate-label {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-2xs);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(233, 238, 248, 0.45);
}

.comm-modal-estimate-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-xl);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.comm-modal-estimate-note {
  font-size: var(--fs-xs);
  line-height: 1.4;
  color: rgba(233, 238, 248, 0.4);
}

.comm-modal-estimate-details {
  font-size: var(--fs-xs);
  color: rgba(233, 238, 248, 0.55);
}

.comm-modal-estimate-details summary {
  cursor: pointer;
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .comm-modal-estimate-details summary:hover {
    color: #e9eef8;
  }
}

.comm-modal-estimate-details ul {
  margin: 0.4rem 0 0;
  padding-left: 1.1rem;
  line-height: 1.5;
}

.comm-modal-body {
  padding: 1.15rem 1.35rem 1.45rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(42, 171, 238, 0.35) transparent;
}

/* Кастомный скроллбар под цвет акцента (Chrome/Edge/Safari) */
.comm-modal-body::-webkit-scrollbar {
  width: 10px;
}

.comm-modal-body::-webkit-scrollbar-track {
  background: transparent;
}

.comm-modal-body::-webkit-scrollbar-thumb {
  background: rgba(42, 171, 238, 0.3);
  border: 3px solid transparent;
  border-radius: 999px;
  background-clip: content-box;
}

@media (hover: hover) {
  .comm-modal-body::-webkit-scrollbar-thumb:hover {
    background: rgba(42, 171, 238, 0.55);
    border: 3px solid transparent;
    background-clip: content-box;
  }
}

@keyframes comm-overlay-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes comm-dialog-in {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 576px) {
  .comm-modal-overlay {
    padding: 0;
  }

  .comm-modal-dialog {
    width: 100%;
    max-height: 94dvh;
    border-radius: 18px;
    border-bottom: none;
  }

  .comm-modal-head {
    padding: 0.95rem 1rem 0.8rem;
  }

  .comm-modal-estimate {
    padding: 0.6rem 1rem;
  }

  .comm-modal-estimate-note {
    display: none;
  }

  .comm-modal-body {
    padding: 0.95rem 1rem 1.25rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .comm-modal-overlay,
  .comm-modal-dialog {
    animation: none;
  }
}
</style>
