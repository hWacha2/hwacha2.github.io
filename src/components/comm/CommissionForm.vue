<script setup>
import {computed, inject, nextTick, reactive, ref, watch} from 'vue'
import {FORMATS, FORMAT_IDS, PRICING, calculateEstimate, getAddons} from '../../data/pricing'
import {DISCORD_URL, TELEGRAM_URL} from '../../data/config'
import {useFormDraft} from '../../composables/useFormDraft'

const t = inject('t')

const emit = defineEmits(['estimate'])

// Политика открывается в новой вкладке, чтобы не потерять черновик
const privacyLink = `${import.meta.env.BASE_URL}privacy`

const MAX_CHARACTERS = 3
const MAX_DESCRIPTION = 1500
const MAX_REFS = 6

const defaults = {
  format: 'portrait',
  characters: 1,
  background: 'none',
  pose: false,
  prop: false,
  pet: false,
  description: '',
  refs: [{url: '', note: ''}],
  deadline: '',
  credit: ''
}

const {form, restored, clear: clearDraft} = useFormDraft('comm-draft-v2', defaults)

// Старый черновик мог хранить ссылки строкой — тогда остаётся одна пустая строка.
// Копируем массив, чтобы правки не меняли defaults и сброс работал предсказуемо.
form.refs = form.refs.map(ref => ({url: ref.url || '', note: ref.note || ''}))
if (!form.refs.length) form.refs.push({url: '', note: ''})

// ─── Надбавки текущего формата ───

const addonPrices = computed(() => Object.fromEntries(
    getAddons(form.format).map(addon => [addon.id, addon.price])
))

const availableAddons = computed(() =>
    getAddons(form.format).filter(addon => ['pose', 'prop', 'pet'].includes(addon.id))
)

const backgroundOptions = computed(() => [
  {id: 'none', labelKey: 'formBgNone', price: 0},
  {id: 'simple', labelKey: 'formBgSimple', price: addonPrices.value.simpleBg || 0},
  {id: 'detailed', labelKey: 'formBgDetailed', price: addonPrices.value.detailedBg || 0}
])

// В портрете нет позы и питомца — сбрасываем, чтобы в заявку не ушло лишнее
watch(() => form.format, () => {
  if (!('pose' in addonPrices.value)) form.pose = false
  if (!('pet' in addonPrices.value)) form.pet = false
  if (!('prop' in addonPrices.value)) form.prop = false
})

const estimate = computed(() => calculateEstimate(form, t))

function changeCharacters(delta) {
  form.characters = Math.min(MAX_CHARACTERS, Math.max(1, form.characters + delta))
}

function addRef() {
  if (form.refs.length >= MAX_REFS) return
  form.refs.push({url: '', note: ''})
}

function removeRef(index) {
  form.refs.splice(index, 1)
  if (!form.refs.length) form.refs.push({url: '', note: ''})
}

// ─── Сборка брифа ───

const fieldErrors = reactive({description: ''})
const copied = ref(false)
const copyFailed = ref(false)
// Подтверждение после перехода в Telegram не скрываем по таймеру:
// человек возвращается из чата и должен видеть, что делать дальше.
const briefConfirmShown = ref(false)
const briefOpen = ref(false)
const briefBox = ref(null)
const descriptionEl = ref(null)

// Любая правка делает старый скопированный текст неактуальным
watch(form, () => {
  if (!briefConfirmShown.value) return
  briefConfirmShown.value = false
  copied.value = false
  copyFailed.value = false
}, {deep: true})

// Итог показываем в шапке модалки — он всегда на виду, а не в конце формы
watch(estimate, () => {
  emit('estimate', {
    total: estimate.value.total,
    base: estimate.value.base,
    parts: estimate.value.parts
  })
}, {immediate: true})

const briefText = computed(() => {
  const background = backgroundOptions.value.find(option => option.id === form.background)
  const lines = [
    t('formBriefGreeting'),
    '',
    `${t('formBriefHeader')}:`,
    '',
    `${t('formFormat')}: ${t(FORMATS[form.format].shortKey)}`,
    `${t('formCharacters')}: ${form.characters}`,
    `${t('formBackground')}: ${background ? t(background.labelKey) : form.background}`,
    `${t('formEstimate')}: $${estimate.value.total}`
  ]

  for (const addon of availableAddons.value) {
    if (form[addon.id]) lines.push(`${t(addon.labelKey)}: +$${addon.price}`)
  }

  lines.push('', `${t('formDescription')}:`, form.description.trim())

  const refs = form.refs.filter(ref => ref.url.trim())
  if (refs.length) {
    lines.push('', `${t('formRefs')}:`)
    for (const ref of refs) {
      const note = ref.note.trim()
      lines.push(note ? `- ${ref.url.trim()} — ${note}` : `- ${ref.url.trim()}`)
    }
  }

  if (form.deadline.trim()) lines.push('', `${t('formDeadline')}: ${form.deadline.trim()}`)
  if (form.credit.trim()) lines.push(`${t('formCredit')}: ${form.credit.trim()}`)

  return lines.join('\n')
})

// Telegram поддерживает подстановку текста в поле ввода: t.me/username?text=...
// Слишком длинный URL браузер или клиент могут обрезать — тогда остаётся буфер.
const TELEGRAM_URL_LIMIT = 3000
const telegramPayload = computed(() => `${TELEGRAM_URL}?text=${encodeURIComponent(briefText.value)}`)
const telegramPrefilled = computed(() => telegramPayload.value.length <= TELEGRAM_URL_LIMIT)
const telegramHref = computed(() => telegramPrefilled.value ? telegramPayload.value : TELEGRAM_URL)

function validate() {
  fieldErrors.description = form.description.trim().length < 10
      ? t('formDescriptionTooShort')
      : ''

  if (fieldErrors.description) {
    nextTick(() => {
      descriptionEl.value?.scrollIntoView({block: 'center', behavior: 'smooth'})
      descriptionEl.value?.focus()
    })
  }

  return !fieldErrors.description
}

async function copyBrief() {
  try {
    await navigator.clipboard.writeText(briefText.value)
    copied.value = true
    copyFailed.value = false
    briefConfirmShown.value = true
    // Кнопка возвращается к обычному виду, а подтверждение остаётся на месте
    window.setTimeout(() => {
      copied.value = false
    }, 4000)
  } catch {
    copyFailed.value = true
    briefConfirmShown.value = true
    briefOpen.value = true
    await nextTick()
    briefBox.value?.focus()
    briefBox.value?.select()
  }
}

function copyAndOpen(event) {
  if (!validate()) {
    event?.preventDefault()
    return
  }
  // Копируем в момент клика; переход по ссылке браузер откроет сам, без блокировки попапов
  copyBrief()
}

function clearDraftAndReset() {
  Object.assign(form, {...defaults, refs: defaults.refs.map(ref => ({...ref}))})
  clearDraft()
  fieldErrors.description = ''
  copyFailed.value = false
  copied.value = false
  briefConfirmShown.value = false
  briefOpen.value = false
}

</script>

<template>
  <div class="comm-form">

      <div v-if="restored" class="comm-draft-note">
        <span>{{ t('formDraftRestored') }}</span>
        <button type="button" class="comm-link-btn" @click="clearDraftAndReset">
          {{ t('formDraftClear') }}
        </button>
      </div>

      <!-- ═══ Формат ═══ -->
      <div class="comm-field" role="group" :aria-label="t('formFormat')">
        <span class="comm-label">{{ t('formFormat') }}</span>
        <div class="comm-choice-row">
          <button
              v-for="formatId in FORMAT_IDS"
              :key="formatId"
              type="button"
              class="comm-choice"
              :class="{ 'is-selected': form.format === formatId }"
              :aria-pressed="form.format === formatId"
              @click="form.format = formatId"
          >
            {{ t(FORMATS[formatId].shortKey) }}
            <span class="comm-choice-price">${{ PRICING[formatId].base }}</span>
          </button>
        </div>
      </div>

      <!-- ═══ Персонажи и фон ═══ -->
      <div class="comm-field-grid">
        <div class="comm-field" role="group" :aria-label="t('formCharacters')">
          <span class="comm-label">{{ t('formCharacters') }}</span>
          <div class="comm-stepper">
            <button type="button" class="comm-stepper-btn" :disabled="form.characters <= 1"
                    :aria-label="t('formCharsDecrease')" @click="changeCharacters(-1)">−
            </button>
            <span class="comm-stepper-value">{{ form.characters }}</span>
            <button type="button" class="comm-stepper-btn" :disabled="form.characters >= MAX_CHARACTERS"
                    :aria-label="t('formCharsIncrease')" @click="changeCharacters(1)">+
            </button>
          </div>
          <span v-if="addonPrices.extraChar" class="comm-hint">
            {{ t('formExtraCharHint') }} +${{ addonPrices.extraChar }}
          </span>
        </div>

        <div class="comm-field" role="group" :aria-label="t('formBackground')">
          <span class="comm-label">{{ t('formBackground') }}</span>
          <div class="comm-choice-row comm-choice-row--wrap">
            <button
                v-for="option in backgroundOptions"
                :key="option.id"
                type="button"
                class="comm-choice comm-choice--small"
                :class="{ 'is-selected': form.background === option.id }"
                :aria-pressed="form.background === option.id"
                @click="form.background = option.id"
            >
              {{ t(option.labelKey) }}
              <span v-if="option.price" class="comm-choice-price">+${{ option.price }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- ═══ Дополнительно ═══ -->
      <div v-if="availableAddons.length" class="comm-field" role="group" :aria-label="t('formAddons')">
        <span class="comm-label">{{ t('formAddons') }}</span>
        <div class="comm-checkbox-row">
          <label v-for="addon in availableAddons" :key="addon.id" class="comm-check">
            <input v-model="form[addon.id]" type="checkbox"/>
            <span>{{ t(addon.labelKey) }}</span>
            <span class="comm-check-price">+${{ addon.price }}</span>
          </label>
        </div>
      </div>

      <!-- ═══ Срок ═══ -->
      <label class="comm-field">
        <span class="comm-label">{{ t('formDeadline') }}</span>
        <input
            v-model="form.deadline"
            type="text"
            class="comm-input"
            maxlength="120"
            :placeholder="t('formDeadlinePlaceholder')"
        />
      </label>

      <!-- ═══ Описание ═══ -->
      <label class="comm-field">
        <span class="comm-label">{{ t('formDescription') }} <span class="comm-req" aria-hidden="true">*</span></span>
        <textarea
            ref="descriptionEl"
            v-model="form.description"
            class="comm-input comm-textarea"
            rows="5"
            :maxlength="MAX_DESCRIPTION"
            :placeholder="t('formDescriptionPlaceholder')"
            :aria-invalid="Boolean(fieldErrors.description)"
        ></textarea>
        <span v-if="fieldErrors.description" class="comm-error">{{ fieldErrors.description }}</span>
        <span class="comm-hint comm-counter">{{ form.description.length }}/{{ MAX_DESCRIPTION }}</span>
      </label>

      <!-- ═══ Референсы ═══ -->
      <div class="comm-field">
        <span class="comm-label">{{ t('formRefs') }}</span>

        <div class="comm-refs">
          <div v-for="(ref, index) in form.refs" :key="index" class="comm-ref-row">
            <input
                v-model="ref.url"
                type="url"
                class="comm-input"
                maxlength="500"
                :placeholder="t('formRefsUrlPlaceholder')"
                :aria-label="t('formRefsUrl')"
                spellcheck="false"
            />
            <input
                v-model="ref.note"
                type="text"
                class="comm-input"
                maxlength="120"
                :placeholder="t('formRefsNotePlaceholder')"
                :aria-label="t('formRefsNote')"
            />
            <button
                type="button"
                class="comm-ref-remove"
                :aria-label="t('formRefsRemove')"
                :title="t('formRefsRemove')"
                @click="removeRef(index)"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>

        <button
            type="button"
            class="comm-ref-add"
            :disabled="form.refs.length >= MAX_REFS"
            @click="addRef"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14"/>
          </svg>
          {{ t('formRefsAdd') }}
        </button>

        <p class="comm-callout">{{ t('formRefsFilesNote') }}</p>
      </div>

      <!-- ═══ Ник для кредитов ═══ -->
      <label class="comm-field">
        <span class="comm-label">{{ t('formCredit') }}</span>
        <input
            v-model="form.credit"
            type="text"
            class="comm-input"
            maxlength="80"
            :placeholder="t('formCreditPlaceholder')"
        />
        <span class="comm-hint">{{ t('formCreditHint') }}</span>
      </label>

      <p class="comm-consent">
        {{ t('formBriefConsent') }}
        <a :href="privacyLink" target="_blank" rel="noopener">{{ t('formConsentPrivacy') }}</a>.
      </p>

      <!-- ═══ Копирование и переход в Telegram ═══ -->
      <div class="comm-form-footer">
        <a
            :href="telegramHref"
            target="_blank"
            rel="noopener noreferrer"
            class="comm-submit"
            @click="copyAndOpen"
        >
          {{ copied
            ? t('formBriefCopied')
            : telegramPrefilled ? t('formBriefSubmit') : t('formBriefSubmitCopy') }}
        </a>
      </div>

      <div v-if="briefConfirmShown" class="comm-fallback" role="status">
        <p class="comm-label">
          {{ copyFailed
            ? t('formBriefCopyFailed')
            : telegramPrefilled ? t('formBriefCopiedHint') : t('formBriefNoPrefill') }}
        </p>
        <div class="comm-fallback-actions">
          <button type="button" class="comm-secondary" @click="copyBrief">
            {{ copied ? t('formCopyAgain') : t('formCopy') }}
          </button>
          <a :href="telegramHref" target="_blank" rel="noopener noreferrer" class="comm-secondary">
            {{ t('formOpenTelegram') }}
          </a>
          <a :href="DISCORD_URL" target="_blank" rel="noopener noreferrer" class="comm-secondary">
            {{ t('formOpenDiscord') }}
          </a>
        </div>
      </div>

      <details class="comm-preview" :open="briefOpen" @toggle="briefOpen = $event.target.open">
        <summary>{{ t('formBriefPreview') }}</summary>
        <textarea
            ref="briefBox"
            class="comm-input comm-textarea"
            rows="8"
            readonly
            :value="briefText"
            @focus="$event.target.select()"
        ></textarea>
      </details>
  </div>
</template>

<style scoped>
.comm-form {
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
  color-scheme: dark;
}

.comm-field {
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
  min-width: 0;
}

.comm-field-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1rem;
}

.comm-label {
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: 1.4;
  color: rgba(233, 238, 248, 0.72);
}

.comm-req {
  color: #6cc8f5;
}

.comm-hint {
  font-size: var(--fs-xs);
  line-height: 1.45;
  color: rgba(233, 238, 248, 0.42);
}

.comm-consent {
  margin: 0.1rem 0 0;
  font-size: var(--fs-xs);
  line-height: 1.55;
  color: rgba(233, 238, 248, 0.45);
}

.comm-consent a {
  color: #6cc8f5;
  text-decoration: underline;
  text-decoration-color: rgba(108, 200, 245, 0.35);
  text-underline-offset: 2px;
}

@media (hover: hover) {
  .comm-consent a:hover {
    color: #9bdaf9;
    text-decoration-color: currentColor;
  }
}

.comm-counter {
  align-self: flex-end;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-2xs);
  font-variant-numeric: tabular-nums;
  color: rgba(233, 238, 248, 0.36);
}

.comm-input {
  width: 100%;
  padding: 0.62rem 0.78rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.035);
  color: #e9eef8;
  font: inherit;
  font-size: var(--fs-body);
  line-height: 1.4;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.comm-input::placeholder {
  color: rgba(233, 238, 248, 0.3);
}

.comm-input:focus {
  outline: none;
  border-color: rgba(42, 171, 238, 0.6);
  background: rgba(255, 255, 255, 0.055);
  box-shadow: 0 0 0 3px rgba(42, 171, 238, 0.12);
}

.comm-textarea {
  resize: vertical;
  min-height: 128px;
  line-height: 1.5;
}

/* Ссылки на референсы: строка = ссылка + пояснение + удалить */
.comm-refs {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.comm-ref-row {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) auto;
  gap: 0.5rem;
  align-items: center;
}

.comm-ref-remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  color: rgba(233, 238, 248, 0.42);
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .comm-ref-remove:hover {
    color: #ff9a9a;
    border-color: rgba(255, 90, 90, 0.4);
    background: rgba(255, 90, 90, 0.08);
  }
}

.comm-ref-remove:active {
  transform: scale(0.96);
}

.comm-ref-remove:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.7);
  outline-offset: 2px;
}

.comm-ref-add {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  align-self: flex-start;
  padding: 0.45rem 0.7rem;
  border-radius: 10px;
  border: 1px dashed rgba(255, 255, 255, 0.16);
  background: transparent;
  color: rgba(233, 238, 248, 0.68);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .comm-ref-add:hover:not(:disabled) {
    border-color: rgba(42, 171, 238, 0.45);
    background: rgba(42, 171, 238, 0.06);
    color: #fff;
  }
}

.comm-ref-add:active:not(:disabled) {
  transform: scale(0.96);
}

.comm-ref-add:disabled {
  opacity: 0.4;
  cursor: default;
}

.comm-ref-add:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.7);
  outline-offset: 2px;
}

/* Заметка, которую не должны пропустить: файлы можно прислать лично */
.comm-callout {
  margin: 0;
  padding: 0.55rem 0.7rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-left: 2px solid #2AABEE;
  background: rgba(255, 255, 255, 0.025);
  color: rgba(233, 238, 248, 0.58);
  font-size: var(--fs-xs);
  line-height: 1.5;
}

.comm-choice-row {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.comm-choice {
  flex: 1 1 0;
  min-width: 96px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.15rem;
  padding: 0.58rem 0.75rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  color: #e9eef8;
  font: inherit;
  font-size: var(--fs-body);
  font-weight: 500;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .comm-choice:hover {
    border-color: rgba(255, 255, 255, 0.22);
    background: rgba(255, 255, 255, 0.05);
  }
}

.comm-choice.is-selected {
  border-color: rgba(42, 171, 238, 0.65);
  background: rgba(42, 171, 238, 0.1);
}

.comm-choice:active {
  transform: scale(0.96);
}

.comm-choice:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.7);
  outline-offset: 2px;
}

.comm-choice--small {
  flex: 1 1 auto;
}

.comm-choice-price {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-2xs);
  font-variant-numeric: tabular-nums;
  color: rgba(233, 238, 248, 0.42);
}

.comm-choice.is-selected .comm-choice-price {
  color: #e9eef8;
}

.comm-stepper {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 0.65rem;
  padding: 0.25rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.035);
}

.comm-stepper-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  color: #e9eef8;
  font: inherit;
  font-size: var(--fs-lead);
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .comm-stepper-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.12);
  }
}

.comm-stepper-btn:active:not(:disabled) {
  transform: scale(0.96);
}

.comm-stepper-btn:disabled {
  opacity: 0.3;
  cursor: default;
}

.comm-stepper-btn:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.7);
  outline-offset: 2px;
}

.comm-stepper-value {
  min-width: 1.4rem;
  text-align: center;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-body);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: #e9eef8;
}

.comm-checkbox-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
}

.comm-check {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.48rem 0.72rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.03);
  font-size: var(--fs-sm);
  line-height: 1.35;
  color: rgba(233, 238, 248, 0.82);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

@media (hover: hover) {
  .comm-check:hover {
    border-color: rgba(255, 255, 255, 0.2);
  }
}

.comm-check:has(input:checked) {
  border-color: rgba(42, 171, 238, 0.55);
  background: rgba(42, 171, 238, 0.08);
}

.comm-check input {
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: #2AABEE;
}

.comm-check-price {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-2xs);
  color: rgba(233, 238, 248, 0.42);
}

.comm-check:has(input:checked) .comm-check-price {
  color: #a8dcf7;
}

.comm-error {
  margin: 0;
  font-size: var(--fs-xs);
  line-height: 1.4;
  color: #ff9a9a;
}

.comm-error--submit {
  padding: 0.6rem 0.75rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 90, 90, 0.28);
  background: rgba(255, 90, 90, 0.08);
}

.comm-form-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.9rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.comm-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.68rem 1.25rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #2AABEE;
  color: #06121c;
  font: inherit;
  font-size: var(--fs-body);
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: filter 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .comm-submit:hover:not(:disabled) {
    filter: brightness(0.92);
  }
}

.comm-submit:active {
  filter: brightness(0.9);
  transform: scale(0.96);
}

.comm-submit:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.75);
  outline-offset: 2px;
}

.comm-submit:disabled {
  opacity: 0.6;
  cursor: default;
}

.comm-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.48rem 0.85rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(233, 238, 248, 0.82);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 500;
  line-height: 1.2;
  text-decoration: none;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .comm-secondary:hover {
    border-color: rgba(42, 171, 238, 0.45);
    background: rgba(255, 255, 255, 0.07);
    color: #fff;
  }
}

.comm-secondary:active {
  transform: scale(0.96);
}

.comm-secondary:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.7);
  outline-offset: 2px;
}

.comm-fallback {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.9rem;
  border-radius: 12px;
  border: 1px solid rgba(42, 171, 238, 0.22);
  background: rgba(42, 171, 238, 0.06);
}

.comm-fallback .comm-label {
  font-size: var(--fs-sm);
  font-weight: 500;
  color: rgba(233, 238, 248, 0.72);
}

.comm-fallback-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.comm-preview {
  font-size: var(--fs-sm);
  color: rgba(233, 238, 248, 0.55);
}

.comm-preview summary {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  cursor: pointer;
  user-select: none;
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .comm-preview summary:hover {
    color: #e9eef8;
  }
}

.comm-preview summary:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.7);
  outline-offset: 2px;
  border-radius: 4px;
}

.comm-preview textarea {
  margin-top: 0.55rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  line-height: 1.55;
  color: rgba(233, 238, 248, 0.72);
  background: rgba(255, 255, 255, 0.025);
}

.comm-draft-note {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.035);
  font-size: var(--fs-sm);
  line-height: 1.4;
  color: rgba(233, 238, 248, 0.62);
}

.comm-link-btn {
  border: none;
  background: none;
  padding: 0;
  color: rgb(174, 180, 189);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

@media (hover: hover) {
  .comm-link-btn:hover {
    color: #e9eef8;
  }
}

.comm-link-btn:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.7);
  outline-offset: 2px;
  border-radius: 4px;
}

@media (max-width: 640px) {
  .comm-field-grid {
    grid-template-columns: 1fr;
  }

  .comm-ref-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .comm-ref-row .comm-input:first-child {
    grid-column: 1 / -1;
  }

  .comm-form-footer {
    justify-content: stretch;
  }

  .comm-submit {
    width: 100%;
  }
}
</style>
