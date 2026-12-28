<template>
  <div>
    <div ref="pageScroller" class="page-scroller">
      <UnderConstructionOverlay v-model="showOverlay"/>

      <!-- Мобильная плашка: появляется, когда шапка ушла из виду
      <div
          class="comm-mobile-bar"
          :class="[slotsBadgeClass, { 'is-visible': showMobileBar }]"
          :aria-hidden="!showMobileBar"
          :inert="!showMobileBar"
      >
        <span class="visually-hidden">{{ slotsBadgeText }}</span>

        <nav class="comm-bar-nav" :aria-label="t('commNavLabel')">
          <a
              v-for="link in sectionLinks"
              :key="link.id"
              :href="`#${link.id}`"
              class="social-btn btn-nav comm-bar-nav-link"
              @click="scrollToSection($event, link.id)"
          >
            {{ t(link.key) }}
          </a>
        </nav>
      </div>
      -->

      <div class="container commissions-page " id="main-content" tabindex="-1">

        <!-- ═══ ШАПКА ═══ -->
        <header ref="commHeader" class="comm-header contglass">


          <div class="ava-container">
            <div class="avatar-holder" :class="{ 'is-loaded': avatarLoaded} ">
              <img :src="avatarUrl" :alt="nickName" class="avatar" width="120" height="120" decoding="async"
                   @load="avatarLoaded = true" @error="avatarLoaded = true"/>
            </div>
          </div>
          <div class="h3 mb-2">{{ nickName }}</div>
          <h1 class="comm-title">{{ t('commTitle') }}</h1>

          <!-- ═══ СТАТУС СЛОТОВ ═══ -->
          <div
              class="comm-status-badge"
              :class="slotsBadgeClass"
              role="status"
              aria-live="polite"
          >
            <span class="visually-hidden">{{ slotsBadgeText }}</span>
            <span class="status-dot" aria-hidden="true"></span>
            <span class="status-label" aria-hidden="true">{{ slotsStatusLabel }}</span>
            <template v-if="slotsShowMeter">
              <span class="status-divider" aria-hidden="true"></span>
              <span class="status-meta" aria-hidden="true">{{ t('commSlotsLabel') }}</span>
              <span class="status-cells" aria-hidden="true">
                <span
                    v-for="n in slotsMeterTotal"
                    :key="n"
                    class="status-cell"
                    :class="{ 'is-booked': n <= slotsData.booked }"
                ></span>
              </span>
              <span class="status-count" aria-hidden="true">{{ slotsData.booked }}/{{ slotsData.total }}</span>
            </template>
          </div>

          <p class="comm-subtitle">{{ t('commSubtitle') }}</p>

          <!-- ═══ НАВИГАЦИЯ ПО СЕКЦИЯМ ═══ -->
          <nav class="comm-nav-row" :aria-label="t('commNavLabel')">
            <a
                v-for="link in sectionLinks"
                :key="link.id"
                :href="`#${link.id}`"
                class="social-btn btn-nav"
                @click="scrollToSection($event, link.id)"
            >
              {{ t(link.key) }}
            </a>
          </nav>


          <hr class="border-1 border-secondary my-3 "/>
          <p class="comm-price-update-date">{{ t('commPriceUpdateDate', {date: formatDate(PRICES_UPDATED_AT)}) }}</p>
        </header>

        <!-- ═══ ОБЕРТКА ДЛЯ ПРОКРУЧИВАЕМОГО КОНТЕНТА ═══ -->
        <div class="comm-content-wrapper contglass">

          <!-- ═══ ЦЕНЫ И ФОРМАТЫ (Стиль Jaykart: Категория -> Примеры -> Цена) ═══ -->
          <section id="pricing" class="comm-section">
            <h2 class="comm-section-title">{{ t('commPricing') }}</h2>
            <div class="comm-pricing-categories">
              <template v-for="(cat, idx) in pricingCategories" :key="idx">
                <div class="comm-price-category-card">
                  <h3 class="comm-category-title">{{ cat.title }}</h3>

                  <div class="comm-category-examples">
                    <div
                        v-for="(imgObj, i) in cat.examples"
                        :key="i"
                        class="gallery-item"
                    >
                      <a href="#" class="thumbnail" @click.prevent="handleClick(imgObj.full)">
            <span class="frame">
              <img :src="imgObj.thumb" :alt="cat.title" loading="lazy" decoding="async" width="300" height="400"/>
            </span>
                      </a>
                    </div>
                  </div>

                  <p class="comm-category-desc">{{ cat.description }}</p>

                  <div class="comm-price-line">
                    <span class="comm-price-label">{{ cat.baseLabel }}</span>
                    <span class="comm-price-value">– ${{ cat.basePrice }}</span>
                  </div>

                  <div v-if="cat.addons.length" class="comm-addons">
                    <div class="comm-addons-title">{{ t('priceAddonsTitle') }}</div>
                    <ul class="comm-addons-list">
                      <li v-for="addon in cat.addons" :key="addon.label" class="comm-addon-row">
                        <span class="comm-addon-name">{{ addon.label }}</span>
                        <span class="comm-addon-price">+${{ addon.price }}</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <!-- разделитель после каждой категории, кроме последней -->
                <hr
                    v-if="idx < pricingCategories.length - 1"
                    class="border-1 border-secondary my-3"
                />
              </template>
            </div>
          </section>
          <section id="will-wont" class="comm-section">
            <h2 class="comm-section-title">{{ t('commWillWont') }}</h2>
            <div class="comm-grid-2">
              <div class="comm-card comm-card--do">
                <h3 class="comm-card-title">
                  <!--
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4fae4e" stroke-width="2">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                  </svg>
                  -->
                  {{ t('commLoveDraw') }}
                </h3>
                <ul class="comm-list">
                  <li v-for="(item, i) in loveDraw" :key="i">{{ item }}</li>
                </ul>
              </div>
              <div class="comm-card comm-card--dont">
                <h3 class="comm-card-title">
                  <!--
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#e03131" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="15" y1="9" x2="9" y2="15"/>
                    <line x1="9" y1="9" x2="15" y2="15"/>
                  </svg>
                  -->
                  {{ t('commDontDraw') }}
                </h3>
                <ul class="comm-list">
                  <li v-for="(item, i) in dontDraw" :key="i">{{ item }}</li>
                </ul>
              </div>
            </div>

          </section>


          <!-- ═══ КАК ЗАКАЗАТЬ ═══ -->
          <section id="how-to" class="comm-section ">
            <h2 class="comm-section-title">{{ t('commHowTo') }}</h2>
            <div class="comm-how-to">
              <ol class="comm-steps">
                <li>{{ t('commStep1') }}</li>
                <li>{{ t('commStep2') }}</li>
                <li>{{ t('commStep3') }}</li>
                <li>{{ t('commStep4') }}</li>
              </ol>
              <div class="comm-howto-actions">
                <template v-if="slotsLoading">
                  <button type="button" class="comm-order-btn is-disabled" disabled>
                    <span class="comm-loading-spinner" aria-hidden="true"></span>
                    {{ t('commStatusLoading') }}
                  </button>
                </template>

                <template v-else-if="slotsError">
                  <p class="comm-closed-note">{{ t('commErrorNote') }}</p>
                  <button type="button" class="comm-order-btn" @click="fetchSlotsStatus({showLoading: true})">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"></path>
                    </svg>
                    {{ t('commErrorRetry') }}
                  </button>
                  <a
                      :href="TELEGRAM_CHANNEL_URL"
                      target="_blank"
                      rel="noopener"
                      class=" btn-telegram comm-cta-btn comm-howto-alt"
                  >
                    {{ t('commErrorNews') }}
                  </a>
                </template>

                <template v-else-if="slotsData.isOpen">
                  <button type="button" class="comm-order-btn"
                          @click="isFormOpen = true"
                  >
                    {{ t('formOpen') }}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6"></path>
                    </svg>
                  </button>
                  <a
                      :href="contactLink"
                      target="_blank"
                      rel="noopener"
                      class="social-btn comm-cta-btn comm-howto-alt"
                  >
                    {{ t('formOrTelegram') }}
                  </a>
                </template>

                <template v-else>
                  <p class="comm-closed-note">{{ t('commClosedNote') }}</p>
                  <a
                      :href="TELEGRAM_CHANNEL_URL"
                      target="_blank"
                      rel="noopener"
                      class="comm-order-btn"
                  >
                    {{ t('commClosedFollow') }}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M7 17 17 7M8 7h9v9"></path>
                    </svg>
                  </a>
                </template>
              </div>
            </div>
          </section>

          <!-- ═══ ВЫПОЛНЕННЫЕ КОМИШКИ ═══ -->
          <section id="completed" class="comm-section">
            <h2 class="comm-section-title">{{ t('commCompleted') }}</h2>
            <div class="comm-completed-grid">
              <div v-for="(work, idx) in completedWorks" :key="idx" class="comm-work-card">
                <div class="comm-work-img-wrapper">
                  <img :src="work.thumb" :alt="work.client" @click="handleClick(work.full)"
                       loading="lazy" decoding="async" width="600" height="600"/>
                </div>
                <div class="comm-work-info">
                  <a class="comm-work-client" :href="work.clientUrl" target="_blank" rel="noopener">@{{
                      work.client
                    }}</a>
                  <div class="comm-work-desc">{{ t(work.desc) }}</div>
                </div>
              </div>
            </div>
          </section>

          <!-- ═══  Terms of Service ═══ -->
          <section id="tos" class="comm-section">
            <h2 class="comm-section-title">{{ t('commTermsOfService') }}</h2>

            <div class="comm-tos">
              <section
                  v-for="(section, i) in tosSections"
                  :key="section.title"
                  class="comm-tos-section"
              >
                <h4 class="comm-tos-section-title">{{ section.title }}</h4>
                <ul class="comm-rules-list">
                  <li v-for="(rule, j) in section.items" :key="j">{{ rule }}</li>
                </ul>
              </section>
            </div>

            <p class="comm-tos-note">
              {{ t('tosPrivacyNote') }}
              <RouterLink :to="{name: 'Privacy'}" target="_blank" rel="noopener">{{ t('tosPrivacyLink') }}</RouterLink>
              .
            </p>
          </section>

        </div> <!-- Конец comm-content-wrapper -->

      </div>
      <footer>
        <div class="container">
          <div class="small text">
            {{ t('footer') }}
            ·
            <RouterLink :to="{name: 'Privacy'}" class="comm-footer-link">{{ t('footerPrivacy') }}</RouterLink>
          </div>
        </div>
      </footer>
    </div>


    <CommissionModal v-if="isFormOpen" @close="isFormOpen = false"/>
  </div>
</template>

<script setup>
import {onMounted, onUnmounted, computed, inject, ref} from 'vue';

const t = inject('t');
const formatDate = inject('formatDate');
const nickName = 'ishwacha';
const avatarUrl = 'ava.webp';
const avatarLoaded = ref(false);
import UnderConstructionOverlay from '../components/UnderConstructionOverlay.vue'
import CommissionModal from '../components/comm/CommissionModal.vue'
import {FORMATS, FORMAT_IDS, PRICING} from '../data/pricing'
import {PRICES_UPDATED_AT} from '../data/dates'
import {TELEGRAM_CHANNEL_URL, TELEGRAM_URL} from '../data/config'

const contactLink = TELEGRAM_URL;

const showOverlay = ref(false)

const isFormOpen = ref(false)

const slotsData = ref({total: 0, booked: 0, available: 0, isOpen: false});
// Пока не пришёл ответ, не показываем «закрыто» — только состояние загрузки
const slotsLoading = ref(true);
// Ошибку показываем, только если статус ещё ни разу не удалось получить:
// иначе разовый сбой при фоновом обновлении скрывал бы известный статус.
const slotsError = ref(false);
const slotsLoaded = ref(false);
let slotsTimer = null;

// Единый текст/класс статуса для шапки и мобильной плашки
const slotsBadgeClass = computed(() => slotsLoading.value
    ? 'status-loading'
    : slotsError.value
        ? 'status-error'
        : slotsData.value.isOpen ? 'status-open' : 'status-closed');

const slotsStatusLabel = computed(() => {
  if (slotsLoading.value) return t('commStatusLoading')
  if (slotsError.value) return t('commStatusError')
  if (slotsData.value.isOpen) return t('commStatusOpen')
  return slotsData.value.total === 0 ? t('commStatusClosedNoSlots') : t('commStatusClosedFull')
});

// Счётчик слотов показываем только когда статус известен и заказы открыты
const slotsShowMeter = computed(() =>
    !slotsLoading.value
    && !slotsError.value
    && slotsData.value.isOpen
    && slotsData.value.total > 0
);

// Больше 6 ячеек в узкой шапке не поместится — дальше остаётся только цифра
const slotsMeterTotal = computed(() => Math.min(slotsData.value.total, 6));

const slotsBadgeText = computed(() => slotsShowMeter.value
    ? `${slotsStatusLabel.value} (${slotsData.value.booked}/${slotsData.value.total})`
    : slotsStatusLabel.value);

// ─── Мобильная плашка, когда шапка ушла из виду ───
const pageScroller = ref(null)
const commHeader = ref(null)
const showMobileBar = ref(false)
let headerObserver = null
let mobileQuery = null

// Позиция прокрутки переживает F5: браузер не всегда восстанавливает
// scrollTop у вложенного контейнера, поэтому запоминаем сами
const SCROLL_KEY = 'commissions:scrollTop'
let scrollSaveFrame = null

const saveScrollPosition = () => {
  if (scrollSaveFrame) return
  scrollSaveFrame = requestAnimationFrame(() => {
    scrollSaveFrame = null
    saveScrollNow()
  })
}

const saveScrollNow = () => {
  sessionStorage.setItem(SCROLL_KEY, String(Math.round(pageScroller.value?.scrollTop || 0)))
}

const restoreScrollPosition = () => {
  if (window.location.hash) return
  const saved = Number(sessionStorage.getItem(SCROLL_KEY))
  if (!Number.isFinite(saved) || saved <= 0) return
  pageScroller.value.scrollTop = saved
}

const syncBarBodyClass = () => {
  // Класс на body нужен, чтобы выровнять кнопку меню по плашке
  document.body.classList.toggle('comm-bar-visible', showMobileBar.value)
}

const handleMobileQueryChange = () => {
  if (!mobileQuery) return
  showMobileBar.value = mobileQuery.matches && !!commHeader.value
      && commHeader.value.getBoundingClientRect().bottom <= 0
  syncBarBodyClass()
}
/**
const setupMobileBar = () => {
  if (!pageScroller.value || !commHeader.value || !('IntersectionObserver' in window)) return

  mobileQuery = window.matchMedia('(max-width: 768px)')
  mobileQuery.addEventListener('change', handleMobileQueryChange)

  headerObserver = new IntersectionObserver(([entry]) => {
    showMobileBar.value = mobileQuery.matches
        && !entry.isIntersecting
        && entry.boundingClientRect.bottom <= 0
    syncBarBodyClass()
  }, {root: pageScroller.value, threshold: 0})

  headerObserver.observe(commHeader.value)
}

**/
const fetchSlotsStatus = async ({showLoading = false} = {}) => {
  if (showLoading) {
    slotsLoading.value = true;
    slotsError.value = false;
  }

  try {
    // Замените на реальный URL вашего воркера
    const response = await fetch('https://ishwacha-comm.gbaranovskaa76.workers.dev/api/slots');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    slotsData.value = data;
    slotsLoaded.value = true;
    slotsError.value = false;
  } catch (e) {
    console.error('Failed to fetch slots', e);
    if (!slotsLoaded.value) slotsError.value = true;
  } finally {
    slotsLoading.value = false;
  }
};
onMounted(() => {
  fetchSlotsStatus();
  // Обновляем статус слотов, пока страница открыта
  slotsTimer = setInterval(fetchSlotsStatus, 300000);

  // Прямая ссылка вида /commissions#tos (например, из формы в новой вкладке)
  const id = window.location.hash.slice(1);
  if (id) {
    setTimeout(() => scrollToSection(null, id, {smooth: false, focus: false}), 60);
  }

  //setupMobileBar();

  // Восстанавливаем позицию до первого замера шапки, чтобы плашка
  // сразу появилась, если страницу обновили внизу
  pageScroller.value?.addEventListener('scroll', saveScrollPosition, {passive: true})
  window.addEventListener('pagehide', saveScrollNow)
  restoreScrollPosition();
});

onUnmounted(() => {
  clearInterval(slotsTimer);
  headerObserver?.disconnect();
  mobileQuery?.removeEventListener('change', handleMobileQueryChange);
  pageScroller.value?.removeEventListener('scroll', saveScrollPosition);
  window.removeEventListener('pagehide', saveScrollNow);
  if (scrollSaveFrame) cancelAnimationFrame(scrollSaveFrame);
  sessionStorage.removeItem(SCROLL_KEY);
  document.body.classList.remove('comm-bar-visible');
});

// ─── Быстрая навигация по секциям ───
const sectionLinks = [
  {id: 'pricing', key: 'navPricing'},
  {id: 'will-wont', key: 'navWillWont'},
  {id: 'how-to', key: 'navHowTo'},
  {id: 'completed', key: 'navCompleted'},
  {id: 'tos', key: 'navTos'}
]

// На мобилке прокручивается .page-scroller, на ПК — окно
function getScrollParent(element) {
  let node = element.parentElement

  while (node && node !== document.body) {
    const style = getComputedStyle(node)
    const scrollable = /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight
    if (scrollable) return node
    node = node.parentElement
  }

  return null
}

// Верх секции ставим на треть экрана от верха
// event === null — вызов не из клика (например, переход по ссылке с хэшем)
function scrollToSection(event, id, options = {}) {
  const target = document.getElementById(id)
  if (!target) return

  event?.preventDefault()

  const {smooth = true, focus = true} = options
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const behavior = smooth && !reduceMotion ? 'smooth' : 'auto'
  const scroller = getScrollParent(target)

  if (scroller) {
    const scrollerTop = scroller.getBoundingClientRect().top
    const targetTop = target.getBoundingClientRect().top - scrollerTop + scroller.scrollTop
    const offset = Math.max(0, targetTop - scroller.clientHeight / 4)
    scroller.scrollTo({top: offset, behavior})
  } else {
    const targetTop = target.getBoundingClientRect().top + window.scrollY
    const offset = Math.max(0, targetTop - window.innerHeight / 4)
    window.scrollTo({top: offset, behavior})
  }

  // Адрес меняем без второго прыжка
  history.replaceState(history.state, '', `#${id}`)

  // Фокус на заголовок секции: полезно для клавиатуры и скринридеров
  if (focus) {
    const heading = target.querySelector('h2')
    if (heading) {
      heading.setAttribute('tabindex', '-1')
      heading.focus({preventScroll: true})
    }
  }
}

const openGalleryModal = inject('openGalleryModal');

const handleClick = (imgSrc) => {
  if (openGalleryModal) {
    openGalleryModal(imgSrc);
  }
}

// ═══ Превью и полные версии работ ═══
const thumbModules = import.meta.glob('/public/commgallery/**/thumbs/*.webp', {
  eager: true,
  query: '?url',
  import: 'default'
});
const fullModules = import.meta.glob('/public/commgallery/*/*.webp', {eager: true, query: '?url', import: 'default'});

const matchFullImage = (thumbPath) => {
  const expectedFullPath = thumbPath.replace('/thumbs/', '/');
  return fullModules[expectedFullPath] || null;
};

const getExamples = (folder) => Object.keys(thumbModules)
    .filter(path => path.includes(`/${folder}/`))
    .map(thumbPath => ({
      thumb: thumbModules[thumbPath],
      full: matchFullImage(thumbPath) || thumbModules[thumbPath]
    }));


const examples = {
  portrets: getExamples('portrets'),
  halfbody: getExamples('halfbody'),
  fullbody: getExamples('fullbody')
};

// ═══ Тексты — computed, чтобы смена языка сразу обновляла страницу ═══
const loveDraw = computed(() => [
  t('commLove1'),
  t('commLove2'),
  t('commLove3'),
  t('commLove4')
]);

const dontDraw = computed(() => [
  t('commDont1'),
  t('commDont2'),
  t('commDont3'),
  t('commDont4')
]);

// ═══ Цены ═══
// Цены живут в src/data/pricing.js — оттуда же считается форма заявки.
const createCategory = (formatId) => {
  const pricing = PRICING[formatId];
  const meta = FORMATS[formatId];

  return {
    title: t(meta.nameKey),
    description: t(meta.descKey),
    baseLabel: t('priceBaseOneChar'),
    basePrice: pricing.base,
    examples: examples[meta.examples],
    addons: pricing.addons.map(addon => ({
      label: t(addon.labelKey),
      price: addon.price
    }))
  };
};

const pricingCategories = computed(() => FORMAT_IDS.map(createCategory));

// ═══ Условия использования: структура → тексты из переводов ═══
const TOS_STRUCTURE = [
  {
    title: 'tosPaymentTitle',
    items: ['tosPayment1', 'tosPayment2', 'tosPayment3']
  },
  {
    title: 'tosDeadlineTitle',
    items: ['tosDeadline1', 'tosDeadline2', 'tosDeadline3']
  },
  {
    title: 'tosRevisionsTitle',
    items: ['tosRevisions1', 'tosRevisions2', 'tosRevisions3']
  },
  {
    title: 'tosRightsTitle',
    items: ['tosRights1', 'tosRights2', 'tosRights3', 'tosRights4', 'tosRights5']
  },
  {
    title: 'tosCancelTitle',
    items: ['tosCancel1', 'tosCancel2', 'tosCancel3']
  },

];

const tosSections = computed(() => TOS_STRUCTURE.map(section => ({
  title: t(section.title),
  items: section.items.map(key => t(key))
})));


const completedWorks = ref([
  {
    thumb: 'commishionsart/thumbs/commish1.webp',
    full: 'commishionsart/commish1.webp',
    client: 'theamberstar.space (bsky)',
    clientUrl: "https://bsky.app/profile/theamberstar.space",
    desc: 'commCompletedDesc1'
  },

]);
</script>
<style scoped>
/* ═══ ОСНОВНОЙ КОНТЕЙНЕР ═══ */
.commissions-page {
  margin: 0 auto;
  padding: 20px 0px;
  color: #fff;
  font-family: inherit;
}

/* ═══ ШАПКА ═══ */
.comm-header {
  text-align: center;
  align-items: center;
  margin-bottom: 20px;
  padding: 32px 20px;
  isolation: isolate;
}

/* Верхний баннер шапки: сильно размытая обложка с главной,
   которая плавно растворяется в фоне карточки */
.comm-header::before {
  content: '';
  position: absolute;
  top: -40px;
  left: -40px;
  right: -40px;
  height: 270px;
  background: url('/comm_cover.webp') center 32% / cover no-repeat;
  filter: blur(18px) brightness(0.6) saturate(1.15);
  opacity: 0.9;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.8) 50%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.8) 50%, transparent 100%);
  pointer-events: none;
  z-index: 0;
}

/* Плёночный шум поверх баннера — убирает бандинг размытия и добавляет фактуру */
.comm-header::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 230px;
  background: url('/noise.svg') 0 0 / 180px 180px repeat;
  opacity: 0.14;
  mix-blend-mode: overlay;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.7) 55%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.7) 55%, transparent 100%);
  pointer-events: none;
  z-index: 0;
}

/* Контент шапки всегда выше фоновых слоёв */
.comm-header > * {
  position: relative;
  z-index: 1;
}

.comm-status-badge {
  --status-color: rgba(233, 238, 248, 0.45);
  display: inline-flex;
  align-items: center;
  gap: 9px;
  max-width: 100%;
  margin: 0 0 16px;
  padding: 7px 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.03);
  color: rgba(233, 238, 248, 0.82);
  font-size: var(--fs-sm);
  font-weight: 500;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.comm-status-badge.status-open {
  --status-color: #66b86a;
}

.comm-status-badge.status-closed {
  --status-color: #d96b6b;
}

.comm-status-badge.status-error {
  --status-color: #e0a94a;
}

.comm-status-badge.status-loading .status-dot {
  animation: status-pulse 1.2s ease-in-out infinite;
}

@keyframes status-pulse {
  0%, 100% {
    opacity: 0.35;
    transform: scale(0.7);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

.status-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--status-color);
}

.status-divider {
  width: 1px;
  height: 14px;
  flex: 0 0 auto;
  background: rgba(255, 255, 255, 0.12);
}

.status-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-2xs);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(233, 238, 248, 0.42);
}

.status-cells {
  display: inline-flex;
  gap: 4px;
}

.status-cell {
  width: 8px;
  height: 8px;
  border-radius: 25%;
  border: 1px solid rgba(102, 184, 106, 0.75);
  background: rgba(102, 184, 106, 0.22);
}

.status-cell.is-booked {
  border-color: rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.35);
}

.status-count {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--fs-xs);
  letter-spacing: 0.02em;
  color: rgba(233, 238, 248, 0.86);
}

.comm-title {
  font-size: var(--fs-2xl);
  font-weight: 700;
  margin: 0 0 12px;
  color: #fff;
}

.comm-subtitle {
  font-size: var(--fs-lead);
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 24px;
  line-height: 1.5;
  max-width: 600px;
  margin-left: auto;
  margin-right: auto;
}

.comm-price-update-date {
  font-size: var(--fs-xs);
  color: rgba(255, 255, 255, 0.7);
  margin: 0;
  line-height: 1.5;
  max-width: 600px;

}

.comm-cta-btn {
  padding: 12px 28px;
  font-size: var(--fs-lead);
  font-weight: 600;
}

.comm-cta-btn--large {
  margin-top: 24px;
  padding: 16px 40px;
  font-size: var(--fs-lg);
}


/* ═══ СЕКЦИИ ═══ */
.comm-section {
  margin-bottom: 48px;
}


.comm-section-title {
  font-size: var(--fs-2xl);
  font-weight: 700;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
  color: #fff;
}


/* ═══ DO'S AND DON'TS ═══ */
.comm-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}


.comm-card-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--fs-lead);
  font-weight: 600;
  margin: 0 0 16px;
  color: #fff;
}

.comm-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.comm-list li {
  font-size: var(--fs-sm);
  color: rgba(255, 255, 255, 0.8);
  padding-left: 20px;
  position: relative;
  line-height: 1.4;
}

.comm-list li::before {
  content: '•';
  position: absolute;
  left: 0;
  color: #229ED9;
  font-weight: bold;
}

/* ═══ ЦЕНЫ ═══ */


.comm-price-header h3 {
  font-size: var(--fs-lg);
  margin: 0 0 8px;
  color: #229ED9;
}


/* ═══ НОВЫЕ СТИЛИ ДЛЯ ЦЕН (Стиль Jaykart) ═══ */
.comm-pricing-categories {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.comm-price-category-card {
  text-align: center;

}


.comm-category-title {
  font-size: var(--fs-2xl);
  font-weight: 800;
  color: #fff;
  margin: 0 0 8px;
}

.comm-category-desc {
  font-size: var(--fs-sm);
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 20px;
  line-height: 1.5;
  max-width: 500px;
  margin-left: auto;
  margin-right: auto;
}

.comm-price-line {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-size: var(--fs-lg);
  font-weight: 600;
  color: #fff;
  letter-spacing: 0.3px;
  margin-bottom: 18px;
}

.comm-price-value {
  color: #229ED9;
  font-weight: 700;
}

.comm-addons {
  max-width: 420px;
  margin: 0 auto;
  text-align: left;
}

.comm-addons-title {
  font-size: var(--fs-xs);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.45);
  margin-bottom: 8px;
}

.comm-addons-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.comm-addon-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.12);
  font-size: var(--fs-sm);
  line-height: 1.4;
}

.comm-addon-row:last-child {
  border-bottom: none;
}

.comm-addon-name {
  color: rgba(255, 255, 255, 0.8);
}

.comm-addon-price {
  margin-left: auto;
  flex-shrink: 0;
  color: #fff;
  font-weight: 400;
  white-space: nowrap;
}


.comm-category-examples {
  display: grid;

  grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 200px));
  justify-content: center; /* два элемента будут по центру, а не слева */
  gap: 12px;
  margin-bottom: 24px;
  max-width: 900px;
  margin-left: auto;
  margin-right: auto;
}

.gallery-item {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4; /* высота = ширина * 4/3, потолок задан шириной */
  min-width: 0;
}

.thumbnail {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 12px;
  overflow: hidden;
  cursor: zoom-in;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
}

.frame {
  display: block;
  width: 100%;
  height: 100%;
  position: relative;
}

.frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
  transition: transform 0.18s ease;
}

@media (hover: hover) {
  .thumbnail:hover .frame img {
    transform: scale(1.02);
  }
}

@media (max-width: 480px) {
  .comm-category-examples {
    /* 100px вместо 80px — иначе превью совсем крошечные */
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr));
    gap: 8px;

  }

}


/* ═══ НОВЫЕ СТИЛИ ДЛЯ ПРАВИЛ ═══ */
.comm-rules-card {
  background: rgba(34, 158, 217, 0.05);
  border: 1px solid rgba(34, 158, 217, 0.15);
  border-radius: 12px;
  padding: 24px;
  margin-top: 24px;
}

.comm-rules-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--fs-lg);
  font-weight: 600;
  margin: 0 0 16px;
  color: #229ED9;
}

.comm-tos {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.comm-tos-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-body);
  font-weight: 600;
  color: #fff;
  margin: 0 0 10px;
}

.comm-tos-section-title::before {
  content: '';
  display: block;
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: #229ED9;
}

.comm-rules-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.comm-rules-list li {
  font-size: var(--fs-sm);
  color: rgba(255, 255, 255, 0.85);
  padding-left: 24px;
  position: relative;
  line-height: 1.5;
}

.comm-rules-list li::before {
  content: '•';
  position: absolute;
  left: 0;
  top: 0;
  color: #229ED9;
  font-weight: bold;
  font-size: var(--fs-lg);
  line-height: 1.1;
}

/* ═══ Политика конфиденциальности ═══ */
.comm-tos-note {
  margin: 20px 0 0;
  font-size: var(--fs-sm);
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.7);
}

.comm-tos-note a,
.comm-footer-link {
  color: #229ED9;
  text-decoration: none;
}

@media (hover: hover) {
  .comm-tos-note a:hover,
.comm-footer-link:hover {
    text-decoration: underline;
  }
}

/* Адаптация для мобильных */
@media (max-width: 480px) {

  .comm-section-title {
    font-size: var(--fs-xl);

  }

  .comm-category-title {
    font-size: var(--fs-lg);
  }

  .comm-price-label {
    font-size: var(--fs-lg);
  }

  .comm-price-line {
    font-size: var(--fs-lg);
  }

  .comm-addon-row {
    font-size: var(--fs-sm);
  }
}

.comm-gallery-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.18s ease;
}

@media (hover: hover) {
  .comm-gallery-item:hover img {
    transform: scale(1.02);
  }
}


.comm-gallery-overlay span {
  color: #fff;
  font-size: var(--fs-sm);
  font-weight: 600;
}

/* ═══ ВЫПОЛНЕННЫЕ РАБОТЫ ═══ */
.comm-completed-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}

.comm-work-card {
  background: rgba(35, 40, 50, 0.6);
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.04);
}

.comm-work-img-wrapper {
  background: rgba(255, 255, 255, 0.03);
  overflow: hidden;
}

.comm-work-img-wrapper img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  cursor: zoom-in;
  transition: transform 0.18s ease;
}

@media (hover: hover) {
  .comm-work-img-wrapper:hover img {
    transform: scale(1.02);
  }
}

.comm-work-info {
  padding: 16px;
}

.comm-work-client {
  font-size: var(--fs-sm);
  font-weight: 700;
  color: #229ED9;
  margin-bottom: 6px;
}

.comm-work-desc {
  font-size: var(--fs-sm);
  color: rgba(255, 255, 255, 0.7);
  line-height: 1.4;
}

.comm-card {
  background: rgba(35, 40, 50, 0.6);
  border-radius: 12px;
  padding: 20px;
  border: 1px solid rgba(255, 255, 255, 0.05);

}

.comm-card--do {
  /* border-left: 3px solid #4fae4e; */
}

.comm-card--dont {
  /* border-left: 3px solid #e03131; */
}


/* ═══ КАК ЗАКАЗАТЬ ═══ */
.comm-how-to {
  background: linear-gradient(200deg, rgba(40, 45, 60, .60), rgba(35, 40, 50, 0.5));
  border-radius: 16px;
  padding: 28px;
  /*border: 1px solid rgba(34, 158, 217, 0.15);*/
  border: 1px solid rgba(255, 255, 255, 0.05);
  text-align: center;
}

.comm-steps {
  text-align: left;
  max-width: 600px;
  margin: 0 auto 24px;
  padding-left: 20px;
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.6;
}

.comm-steps li {
  margin-bottom: 12px;
  font-size: var(--fs-body);
}

.comm-steps li::marker {
  color: #229ED9;
  font-weight: bold;
}

.comm-howto-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.comm-closed-note {
  flex: 0 0 100%;
  max-width: 560px;
  margin: 0 0 4px;
  color: rgba(255, 255, 255, 0.72);
  font-size: var(--fs-body);
  line-height: 1.5;
}

.comm-loading-spinner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: comm-spin 0.8s linear infinite;
}

@keyframes comm-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .comm-status-badge.status-loading .status-dot,
  .comm-loading-spinner {
    animation: none;
  }
}

.comm-order-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 30px;
  border: none;
  border-radius: 50rem;
  background: linear-gradient(135deg, #2AABEE, #229ED9);
  color: #06121c;
  font-size: var(--fs-lead);
  font-weight: 700;
  box-shadow: 0 5px 10px rgba(42, 171, 238, 0.28);
  transition: all 0.2s ease;
}

@media (hover: hover) {
  .comm-order-btn:hover {
    filter: brightness(0.80);
  }
}
.comm-order-btn:active
{
  filter: brightness(0.80);
transform: scale(0.98);
}

.comm-howto-alt {
  padding: 11px 20px;
  font-size: var(--fs-sm);
}

/* ═══ АДАПТИВНОСТЬ ═══ */
@media (max-width: 768px) {
  .comm-grid-2 {
    grid-template-columns: 1fr;
  }

  .comm-title {
    font-size: var(--fs-xl);
  }


}

@media (max-width: 480px) {


  .comm-how-to {
    padding: 20px 16px;
  }

  .comm-steps {
    padding-left: 16px;
    font-size: var(--fs-sm);
  }
}

/* ═══ АДАПТИВНОСТЬ: БОКОВАЯ ПАНЕЛЬ НА ПК ═══ */
@media (min-width: 992px) {
  .comm-section {
    margin-bottom: 0;
  }

  .commissions-page {
    display: grid;
    /* Левая колонка 320px для шапки, правая занимает всё остальное место */
    grid-template-columns: 320px 1fr;
    gap: 48px;
    /* ВАЖНО: align-items: start необходим, чтобы sticky работал корректно в grid */
    align-items: start;
  }

  .comm-header {
    position: sticky;
    top: 80px;
    z-index: 10;
    margin-bottom: 0; /* Убираем нижний отступ, так как теперь он сбоку */
  }

  .comm-subtitle {
    margin-left: 0; /* Сбрасываем центрирование для боковой панели */
    margin-right: 0;
  }

  .comm-content-wrapper {
    display: flex;
    flex-direction: column;
    margin-top: 60px;
    gap: 48px; /* Расстояние между прокручиваемыми секциями */
    min-width: 0; /* Предотвращает переполнение grid-ячейки */
  }

  /* Немного улучшаем сетку Do/Don't для боковой панели, если нужно,
     но 2 колонки внутри секции и так хорошо впишутся в правую часть */
  .comm-how-to {
    text-align: left; /* Выравниваем шаги по левому краю на ПК */
  }

  .comm-steps {
    margin: 0 0 24px 0; /* Сбрасываем auto-центровку */
  }
}

/* ═══ МОБИЛЬНАЯ АДАПТАЦИЯ (Оставляем как было, но немного чистим) ═══ */
@media (max-width: 768px) {
  .comm-grid-2 {
    grid-template-columns: 1fr;
  }

  .comm-title {
    font-size: var(--fs-xl);
  }


}

@media (max-width: 480px) {


  .comm-how-to {
    padding: 20px 16px;
  }

  .comm-steps {
    padding-left: 16px;
    font-size: var(--fs-sm);
  }
}


/* ═══ Аватар ═══ */
.ava-container {
  flex-direction: column;
  justify-content: center;
  align-items: center;
  display: flex;

}

.avatar {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  object-fit: cover;
  border: 4px solid rgba(20, 25, 30, 0.9);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.6);
}

.avatar-holder {
  position: relative;
  display: inline-block;
  width: min-content;
  overflow: hidden;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.07);

}

.avatar-holder .avatar {
  opacity: 0;
  transition: opacity .4s ease;
  display: block;
}

.avatar-holder.is-loaded .avatar {
  opacity: 1;
}

.avatar-holder:not(.is-loaded)::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent);
  animation: avatar-shimmer 1.5s infinite;
}

@keyframes avatar-shimmer {
  100% {
    transform: translateX(100%);
  }
}

/* ═══ НАВИГАЦИЯ В ШАПКЕ ═══ */
/* По умолчанию (mobile first): в строку, с переносом */
.comm-nav-row {
  display: flex;
  flex-wrap: wrap;
  flex-direction: row;
  gap: 10px;
  justify-content: center;
  margin-top: 16px;
}

/* Стиль кнопок: наследуем .social-btn, но делаем компактнее */
.btn-nav {
  justify-content: center;
  gap: .45rem;
  padding: .45rem 1rem;
  min-width: 0;
  font-size: var(--fs-sm);
  color: rgba(255, 255, 255, .85);
  background: rgba(225, 225, 255, .05);
  border: 1px solid rgba(255, 255, 255, .12);
  transition: all .2s ease;
}



/* На ПК — в столбик на всю ширину сайдбара */
@media (min-width: 992px) {
  .comm-nav-row {
    flex-direction: column;
    align-items: stretch;
    max-width: 280px;
    margin-left: auto;
    margin-right: auto;
  }
}

/* ═══ СТИЛИ ДЛЯ НЕАКТИВНОЙ КНОПКИ ЗАЯВКИ ═══ */
.comm-order-btn.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
  filter: grayscale(100%);
  box-shadow: none;
  transform: none !important;
}

/* НОВЫЙ стиль для ссылки Telegram */
.comm-howto-alt.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
  filter: grayscale(100%);
  pointer-events: none; /* Запрещает клики по ссылке */
  transform: none !important;
  box-shadow: none !important;
  text-decoration: none !important;
}

/* ═══ МОБИЛЬНАЯ ПЛАШКА ПРИ ПРОКРУТКЕ ═══ */
.comm-mobile-bar {
  display: none;
}

@media (max-width: 768px) {
  .comm-mobile-bar {
    position: fixed;
    top: 8px;
    left: 8px;
    right: 8px;
    z-index: 998;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 54px;
    padding: 0 46px 0 6px;
    border-radius: 9999px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: rgba(17, 23, 33, 0.92);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
    opacity: 0;
    transform: translateY(calc(-100% - 14px));
    pointer-events: none;
    transition: transform .28s cubic-bezier(.4, 0, .2, 1), opacity .28s ease;
    /* Цвет свечения слева — по статусу слотов */
    --bar-status: rgba(255, 255, 255, 0.4);
  }

  .comm-mobile-bar.is-visible {
    opacity: 1;
    transform: translateY(0);
    pointer-events: auto;
  }

  .comm-mobile-bar.status-open {
    --bar-status: #4fae4e;
  }

  .comm-mobile-bar.status-closed {
    --bar-status: #e03131;
  }

  .comm-mobile-bar.status-error {
    --bar-status: #f0b35a;
  }

  .comm-mobile-bar.status-loading {
    --bar-status: rgba(255, 255, 255, 0.55);
  }

  /* Линия и её глоу вдоль левого скруглённого края плашки.
     Маска обрезает их слева, чтобы свечение не уезжало в середину.
  .comm-mobile-bar::before,
  .comm-mobile-bar::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    -webkit-mask-image: linear-gradient(90deg, #000 0, transparent 30px);
    mask-image: linear-gradient(90deg, #000 0, transparent 30px);
  }
*/


  /* Сама линия: повторяет дугу торца */
  .comm-mobile-bar::before {
    border: 2px solid var(--bar-status);
    opacity: 0.9;
  }

  /* Мягкое свечение вокруг линии */
  .comm-mobile-bar::after {
    box-shadow: inset 0 0 0 3px var(--bar-status),
    inset 0 0 24px 2px var(--bar-status);
    filter: blur(7px);
    opacity: 0.55;
  }


  @media (prefers-reduced-motion: no-preference) {
    .comm-mobile-bar.status-loading::after {
      animation: comm-bar-breathe 1.8s ease-in-out infinite;
    }
  }

  @keyframes comm-bar-breathe {
    0%, 100% {
      opacity: 0.3;
    }
    50% {
      opacity: 0.7;
    }
  }

  .comm-bar-nav {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1 1 auto;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    /* Отступы тут, а не в плашке: маска гасит именно их,
       поэтому докрученная до конца кнопка не уходит в тень */
    padding: 0 20px 0 8px;
    scrollbar-width: none;
    -ms-overflow-style: none;
    /* Мягко намекаем, что список можно листать в обе стороны */
    -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%);
    mask-image: linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%);
  }

  .comm-bar-nav::-webkit-scrollbar {
    display: none;
  }

  .comm-bar-nav-link {
    flex: 0 0 auto;
    height: 30px;
    min-width: 0;
    padding: 0 10px;
    border-radius: 9999px;
    font-size: var(--fs-xs);
    line-height: 1;
    white-space: nowrap;
  }
}

/* ═══ Новый блок «Как заказать» ═══ */
.comm-content-wrapper {
  padding: 28px;
}

.comm-how-to {
  padding: 20px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(30, 35, 45, 1);
  text-align: left;
}

.comm-steps {
  list-style: none;
  counter-reset: comm-step;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 660px;
  margin: 0 0 22px;
  padding: 0;
}

.comm-steps li {
  counter-increment: comm-step;
  position: relative;
  margin: 0;
  padding-left: 2.2rem;
  font-size: var(--fs-lead);
  line-height: var(--lh-body);
  color: rgba(233, 238, 248, 0.78);
}

.comm-steps li::before {
  content: counter(comm-step, decimal-leading-zero);
  position: absolute;
  left: 0;
  top: 0.12rem;
  font-family: inherit;
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: var(--lh-body);
  font-variant-numeric: tabular-nums;
  color: #229ED9;
}

.comm-howto-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
}

.comm-closed-note {
  flex: 0 0 100%;
  max-width: 60ch;
  margin: 0;
  font-size: var(--fs-body);
  line-height: 1.5;
  color: rgba(233, 238, 248, 0.62);
}

.comm-loading-spinner {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: comm-spin 0.8s linear infinite;
}

.comm-order-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0.7rem 1.25rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  background: #2AABEE;
  box-shadow: none;
  color: #06121c;
  font: inherit;
  font-size: var(--fs-lead);
  font-weight: 600;
  line-height: var(--lh-tight);
  text-decoration: none;
  cursor: pointer;
  transition: filter 0.15s ease, transform 0.1s ease, border-color 0.15s ease;
}

@media (hover: hover) {
  .comm-order-btn:hover {
    filter: brightness(0.92);
  }
}

.comm-order-btn:active {
  filter: brightness(0.9);
  transform: scale(0.96);
}

.comm-order-btn:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.75);
  outline-offset: 2px;
}

.comm-order-btn.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
  filter: grayscale(100%);
  box-shadow: none;
  transform: none !important;
}

.comm-howto-alt {
  min-width: 0;
  justify-content: center;
  padding: 0.7rem 1.2rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  color: rgba(233, 238, 248, 0.78);
  font-size: var(--fs-body);
  font-weight: 500;
  line-height: var(--lh-tight);
  text-decoration: none;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
}

@media (hover: hover) {
  .social-btn.comm-howto-alt:hover,
  .comm-howto-alt:hover {
    filter: none;
    border-color: rgba(42, 171, 238, 0.45);
    background: rgba(255, 255, 255, 0.07);
    color: #fff;
  }
}

.comm-howto-alt:active {
  transform: scale(0.96);
}

.comm-howto-alt:focus-visible {
  outline: 2px solid rgba(42, 171, 238, 0.75);
  outline-offset: 2px;
}

.comm-howto-alt.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
  filter: grayscale(100%);
  pointer-events: none;
  transform: none !important;
  text-decoration: none !important;
}

@media (max-width: 768px) {
  .comm-content-wrapper {
    padding: 20px 16px;
  }
}

@media (max-width: 576px) {
  .comm-how-to {
    padding: 16px;
  }

  .comm-howto-actions .comm-order-btn,
  .comm-howto-actions .comm-howto-alt {
    flex: 1 1 auto;
  }
}</style>