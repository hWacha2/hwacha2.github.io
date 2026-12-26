// Разбор имён файлов архива (public/arts, public/memes, public/videos).
//
// Формат:
//   [YYYY-MM-DD_]<основа>__type=mem+edit__tag=genshin_impact+frieren.<ext>
//
// - дата берётся из начала имени (YYYY-MM-DD), если она есть;
// - теги идут после двойного подчёркивания "__" блоками;
// - блок без "=" считается тегом фандома: "__gta_sa" === "__tag=gta_sa";
// - несколько значений в блоке разделяются "+";
// - параметры: type (тип контента, в основном для видео) и tag (игра/фандом).
// Блоков может быть сколько угодно, одинаковые значения схлопываются.

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif)$/i
const VIDEO_EXT_RE = /\.(mp4|webm|mov)$/i

const FACETS = {
  type: 'type',
  types: 'type',
  tag: 'tag',
  tags: 'tag',
  fandom: 'tag',
  game: 'tag',
}

export {IMAGE_EXT_RE, VIDEO_EXT_RE}

// Служебный тег: файлы с одинаковой датой и этим тегом склеиваются в одну карточку-пару кадров.
// На сайте он не показывается как обычный тег и не попадает в фильтр.
export const FRAME_GROUP_TAG = 'pair'

// Служебные теги языка перевода: на сайте показывается только версия,
// совпадающая с выбранным языком (с откатом на другую, если её нет).
// Как обычные теги они не показываются и в фильтр не попадают.
export const LANGUAGE_TAGS = ['ru', 'en']

function normalizeValue(value) {
  return value.trim().toLowerCase().replace(/\s+/g, '_')
}

export function parseArchiveFilename(file) {
  const dot = file.lastIndexOf('.')
  const stem = dot > 0 ? file.slice(0, dot) : file
  const [base = '', ...blocks] = stem.split('__')

  const date = base.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || ''
  const types = []
  const tags = []
  const warnings = []
  const seen = {type: new Set(), tag: new Set()}

  if (/\s/.test(file)) {
    warnings.push('в имени файла есть пробелы — лучше заменить их на "_"')
  }

  const addValues = (facet, valuesPart, keyLabel) => {
    const values = valuesPart
      .split('+')
      .map(normalizeValue)
      .filter(Boolean)

    if (!values.length) {
      warnings.push(`пустое значение у "${keyLabel}"`)
      return
    }

    const list = facet === 'type' ? types : tags
    for (const value of values) {
      if (seen[facet].has(value)) continue
      seen[facet].add(value)
      list.push(value)
    }
  }

  for (const rawBlock of blocks) {
    const block = rawBlock.trim()
    if (!block) {
      warnings.push('пустой блок тегов "__"')
      continue
    }

    const eq = block.indexOf('=')
    if (eq === -1) {
      // короткая запись: "__genshin_impact" — это тег фандома
      addValues('tag', block, block)
      continue
    }

    const key = block.slice(0, eq).trim().toLowerCase()
    const value = block.slice(eq + 1)
    const facet = FACETS[key]
    if (!facet) {
      warnings.push(`неизвестный параметр "${key}" — используй type= или tag=`)
      continue
    }
    addValues(facet, value, key)
  }

  return {date, base, types, tags, warnings}
}

// Для показа на сайте: genshin_impact → "genshin impact"
export function formatTagLabel(tag) {
  return String(tag || '').replace(/_/g, ' ')
}
