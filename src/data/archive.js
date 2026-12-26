import {mods, project} from './homeData'
import {FRAME_GROUP_TAG, LANGUAGE_TAGS} from './archiveTags'
import media from 'virtual:archive'

// Файлы из public/arts, public/memes, public/videos собираются при сборке/запуске Vite.
// Дата и теги берутся из имени файла: см. src/data/archiveTags.js и ARCHIVE_FILES.md.
// encodeURI, а не encodeURIComponent: "=" и "+" в тегах должны остаться как есть,
// иначе статический сервер Vite не находит файл по %3D/%2B и отдаёт fallback HTML.
const encodeFileName = (file) => encodeURI(file).replace(/[?#]/g, (char) => encodeURIComponent(char))

const SERVICE_TAGS = new Set([FRAME_GROUP_TAG, ...LANGUAGE_TAGS])

function stripServiceTags(list) {
  return (list || []).filter((tag) => !SERVICE_TAGS.has(tag))
}

function itemLanguage(tags) {
  return (tags || []).find((tag) => LANGUAGE_TAGS.includes(tag)) || ''
}

// Ключ перевода: одинаковый у ru/en-версий одного мема.
// В именах из Telegram (дата_номер_канал_пост) порядковый номер у версий
// отличается, поэтому его отбрасываем; у остальных файлов ключ — основа имени.
function localizedKey(file, date) {
  const dot = file.lastIndexOf('.')
  const stem = dot > 0 ? file.slice(0, dot) : file
  const [base = ''] = stem.split('__')
  const parts = base.split('_')
  const isTelegram = parts.length >= 4 && parts.slice(1).every((part) => /^\d+$/.test(part))
  // parts: [дата, порядковый_номер, канал, пост] → оставляем "канал_пост"
  const identity = isTelegram ? parts.slice(2).join('_') : base
  return `${date || ''}|${identity}`
}

// Порядковый номер кадра из имени: 2024-01-28_0166_... или 2026-03-22_0001.
function frameSequence(file) {
  const dot = file.lastIndexOf('.')
  const stem = dot > 0 ? file.slice(0, dot) : file
  const [base = ''] = stem.split('__')
  const rest = base.replace(/^\d{4}-\d{2}-\d{2}[_-]?/, '')
  const token = rest.split('_')[0]
  return /^\d+$/.test(token) ? Number(token) : null
}

// Карточки-пары: файлы с одинаковой датой и служебным тегом FRAME_GROUP_TAG
// склеиваются в кадры, только если их порядковые номера идут подряд
// (…0001 + …0002 — одна карточка, …0011 + …0012 — уже другая).
// Пары разных языков не смешиваются: ключ включает язык перевода.
function groupFramePairs(items) {
  const buckets = new Map()
  for (const item of items) {
    if (!item.date || !item.tags?.includes(FRAME_GROUP_TAG)) continue
    const key = `${item.date}|${item.lang || ''}`
    const bucket = buckets.get(key) || {numbered: [], unnumbered: []}
    const seq = frameSequence(item.file)
    if (seq === null) {
      bucket.unnumbered.push(item)
    } else {
      bucket.numbered.push({item, seq})
    }
    buckets.set(key, bucket)
  }

  const groups = []
  const compareFiles = (a, b) => a.file.localeCompare(b.file, undefined, {numeric: true})
  const flushRun = (run) => {
    if (run.length > 1) groups.push(run.sort(compareFiles))
  }

  for (const bucket of buckets.values()) {
    bucket.numbered.sort((a, b) => a.seq - b.seq || compareFiles(a.item, b.item))
    let run = []
    for (const entry of bucket.numbered) {
      const prev = run[run.length - 1]
      if (prev && entry.seq !== prev.seq + 1) {
        flushRun(run.map((value) => value.item))
        run = []
      }
      run.push(entry)
    }
    flushRun(run.map((value) => value.item))
    // Файлы без порядкового номера ведут себя как раньше: одна пара на дату.
    flushRun(bucket.unnumbered.sort(compareFiles))
  }

  const pairByFirst = new Map()
  for (const group of groups) {
    for (const item of group) pairByFirst.set(item, group)
  }

  const used = new Set()
  const result = []
  for (const item of items) {
    const group = pairByFirst.get(item)
    if (group) {
      if (used.has(group)) continue
      used.add(group)
      const frames = group.map((frame) => ({
        ...frame,
        tags: stripServiceTags(frame.tags),
        typeTags: stripServiceTags(frame.typeTags),
      }))
      result.push({
        ...frames[0],
        frames,
      })
      continue
    }
    result.push({
      ...item,
      tags: stripServiceTags(item.tags),
      typeTags: stripServiceTags(item.typeTags),
    })
  }
  return result
}

// ru/en-версии одного мема показываем одной карточкой: выбираем версию
// под текущий язык сайта, а если её нет — берём любую доступную.
export function localizeItems(items, lang) {
  const groups = new Map()
  for (const item of items) {
    if (!item.lang || !item.localizationKey) continue
    const group = groups.get(item.localizationKey) || new Map()
    if (!group.has(item.lang)) group.set(item.lang, item)
    groups.set(item.localizationKey, group)
  }

  const fallbackOrder = lang === 'ru' ? ['ru', 'en'] : ['en', 'ru']
  const chosen = new Map()
  for (const [key, group] of groups) {
    const pick = fallbackOrder.map((code) => group.get(code)).find(Boolean) || group.values().next().value
    if (pick) chosen.set(key, pick)
  }

  const used = new Set()
  const result = []
  for (const item of items) {
    if (!item.lang || !item.localizationKey) {
      result.push(item)
      continue
    }
    const pick = chosen.get(item.localizationKey) || item
    if (used.has(pick)) continue
    used.add(pick)
    result.push(pick)
  }
  return result
}

function withLanguageFields({file, date, tags}) {
  const list = tags || []
  const lang = itemLanguage(list)
  return {
    lang,
    localizationKey: lang ? localizedKey(file, date || '') : '',
  }
}

function imageItems(dir) {
  const items = (media[dir] || []).map(({file, thumb, width, height, date, types, tags}) => {
    // В сетке — лёгкое WebP-превью из <dir>/thumbs (если сгенерировано),
    // в модалке — оригинал из public/arts или public/memes без пересжатия.
    const src = `/${dir}/${encodeFileName(file)}`
    const preview = thumb ? `/${dir}/thumbs/${encodeFileName(thumb)}` : src
    return {
      type: 'image',
      thumb: preview,
      full: src,
      date: date || '',
      file,
      width,
      height,
      typeTags: types || [],
      tags: tags || [],
      ...withLanguageFields({file, date, tags}),
    }
  })
  return groupFramePairs(items)
}

const videoItems = (media.videos || []).map(({file, thumb, preview, width, height, date, types, tags}) => ({
  type: 'video',
  src: `/videos/${encodeFileName(file)}`,
  // Лёгкие превью для ленты: статичный WebP-кадр и короткое WebM-видео.
  // В модалке по-прежнему играет оригинал из /videos.
  thumb: thumb ? `/videos/thumbs/${encodeFileName(thumb)}` : '',
  preview: preview ? `/videos/thumbs/${encodeFileName(preview)}` : '',
  date: date || '',
  file,
  width,
  height,
  typeTags: stripServiceTags(types),
  tags: stripServiceTags(tags),
  ...withLanguageFields({file, date, tags}),
}))

// Архив работ. Каждая вкладка — {id, titleKey, emptyKey, items, layout?}.
// items:
//   изображение — {type: 'image', thumb, full, date, file, typeTags, tags}
//   видео       — {type: 'video', src, date, file, width, height, typeTags, tags}
//   ссылка      — {type: 'link', kind: 'mod' | 'program', title, img, link, description, ...}
export const archiveTabs = [
  {
    id: 'arts',
    titleKey: 'archiveArts',
    emptyKey: 'archiveArtsEmpty',
    items: imageItems('arts'),
  },
  {
    id: 'memes',
    titleKey: 'archiveMemes',
    emptyKey: 'archiveMemesEmpty',
    items: imageItems('memes'),
  },
  {
    id: 'videos',
    titleKey: 'archiveVideos',
    emptyKey: 'archiveVideosEmpty',
    items: videoItems,
  },
  {
    id: 'mods',
    titleKey: 'archiveMods',
    emptyKey: 'archiveModsEmpty',
    layout: 'cards',
    items: [
      ...project.map((item) => ({...item, img: (item.img || '').trim(), type: 'link', kind: 'program'})),
      ...mods.map((item) => ({...item, img: (item.img || '').trim(), type: 'link', kind: 'mod'})),
    ],
  },
]
