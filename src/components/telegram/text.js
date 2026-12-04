const URL_RE = /https?:\/\/[^\s<]+[^\s<.,;:!?)\]]/g
const MENTION_RE = /(^|[\s(])(@[A-Za-z0-9_]{3,})/g

export function escapeHtml(value) {
  return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
}

/**
 * Безопасный linkify: сначала экранируем весь текст, потом подставляем ссылки.
 * URL временно заменяются токенами, чтобы регулярка упоминаний не залезла в href.
 */
export function linkify(value) {
  const escaped = escapeHtml(value)
  const links = []

  const withPlaceholders = escaped.replace(URL_RE, (url) => {
    const index = links.push(
        `<a href="${url}" target="_blank" rel="noopener" class="tg-inline-link">${url}</a>`
    ) - 1
    return `\u0000${index}\u0000`
  })

  const withMentions = withPlaceholders.replace(
      MENTION_RE,
      (match, prefix, mention) => `${prefix}<a href="https://t.me/${mention.slice(1)}" target="_blank" rel="noopener" class="tg-mention">${mention}</a>`
  )

  return withMentions
      .replace(/\u0000(\d+)\u0000/g, (_, index) => links[Number(index)] ?? '')
      .replace(/\n/g, '<br>')
}

export function truncate(value, max) {
  if (!value) return ''
  return value.length > max ? `${value.slice(0, max)}...` : value
}

export function formatViews(value) {
  if (!value) return ''
  const compact = String(value).trim().replace(/\s/g, '')

  // Telegram уже отдаёт сокращённый вид («1.07K», «2.4M») — не портим его.
  if (/[KkMm]$/.test(compact)) return compact

  const number = Number.parseFloat(compact)
  if (Number.isNaN(number)) return String(value)
  if (number >= 1_000_000) return `${(number / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (number >= 1_000) return `${(number / 1_000).toFixed(1).replace('.0', '')}K`
  return String(number)
}

export function formatTime(iso, locale = 'ru-RU') {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** Ключ календарного дня для группировки постов. */
export function dayKey(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

/** Дата без времени — для разделителей между днями. */
export function formatDay(iso, locale = 'ru-RU') {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const options = {day: 'numeric', month: 'long'}
  // Год показываем только для старых постов — как в Telegram.
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric'

  return new Intl.DateTimeFormat(locale, options).format(date)
}

export function formatFullDate(iso, locale = 'ru-RU') {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** Promise.all с ограничением параллельности. */
export async function mapLimit(items, limit, worker) {
  const list = Array.from(items)
  const results = new Array(list.length)
  let cursor = 0

  const runners = Array.from({length: Math.min(limit, list.length)}, async () => {
    while (cursor < list.length) {
      const index = cursor++
      results[index] = await worker(list[index], index)
    }
  })

  await Promise.all(runners)
  return results
}
