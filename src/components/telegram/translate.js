export const TRANSLATE_CACHE_PREFIX = 'tgtr_'
const CACHE_VERSION = 'v2'

function hashText(value) {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0
  }
  return hash.toString(36)
}

function cleanupLegacy(prefix, version) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key?.startsWith(prefix) && !key.startsWith(`${prefix}${version}_`)) {
        localStorage.removeItem(key)
      }
    }
  } catch {
    // Приватный режим или отключённое хранилище — просто живём без кэша.
  }
}

function readCache(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeCache(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Квота или приватный режим — не критично.
  }
}

/**
 * Перевод постов на текущий язык сайта.
 * Кэш в памяти + localStorage, чтобы не дёргать API при каждом открытии.
 */
export function createTranslator({
  proxyBase = '',
  version = CACHE_VERSION,
  fetchImpl = fetch,
} = {}) {
  const memory = new Map()
  cleanupLegacy(TRANSLATE_CACHE_PREFIX, version)

  async function fetchJson(url) {
    // Сначала напрямую: у обоих endpoint'ов обычно есть CORS.
    // Прокси — запасной путь, если прямой запрос заблокирован.
    const candidates = proxyBase
        ? [url, `${proxyBase}${encodeURIComponent(url)}`]
        : [url]

    for (const candidate of candidates) {
      try {
        const response = await fetchImpl(candidate)
        if (!response.ok) continue
        return await response.json()
      } catch {
        // Пробуем следующий вариант.
      }
    }
    return null
  }

  async function translate(text, lang) {
    if (!text || !lang || lang === 'ru') return text
    if (text.length > 4500 || text.trim().length < 2) return text

    const key = `${TRANSLATE_CACHE_PREFIX}${version}_${lang}_${hashText(text)}`
    const cached = memory.get(key) ?? readCache(key)
    if (cached) {
      memory.set(key, cached)
      return cached
    }

    const query = encodeURIComponent(text)
    let result = ''

    const google = await fetchJson(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${lang}&dt=t&q=${query}`
    )
    if (Array.isArray(google?.[0])) {
      result = google[0].map((part) => part?.[0] || '').join('')
    }

    if (!result) {
      const myMemory = await fetchJson(
          `https://api.mymemory.translated.net/get?q=${query}&langpair=ru|${lang}`
      )
      const candidate = myMemory?.responseData?.translatedText
      if (candidate && !/MYMEMORY WARNING/i.test(candidate)) result = candidate
    }

    if (!result || result === text) return text

    memory.set(key, result)
    writeCache(key, result)
    return result
  }

  return {translate}
}
