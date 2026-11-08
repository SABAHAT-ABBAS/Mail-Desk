const SUPPORTED_TOP_LEVEL_DOMAINS = new Set([
  'ac', 'ae', 'ai', 'app', 'ar', 'at', 'au', 'be', 'bg', 'biz', 'br', 'by',
  'ca', 'ch', 'cl', 'cloud', 'cn', 'co', 'com', 'coop', 'cz', 'de', 'dev',
  'dk', 'edu', 'email', 'es', 'eu', 'fi', 'fr', 'gov', 'gr', 'hk', 'hu',
  'id', 'ie', 'il', 'in', 'info', 'int', 'io', 'ir', 'is', 'it', 'jp', 'kr',
  'lt', 'lu', 'lv', 'me', 'mil', 'museum', 'mx', 'name', 'net', 'nl', 'no',
  'nz', 'online', 'org', 'ph', 'pk', 'pl', 'pro', 'pt', 'ro', 'ru', 'sa',
  'se', 'sg', 'site', 'store', 'tech', 'tr', 'tv', 'tw', 'ua', 'uk', 'us',
  'vn', 'xyz', 'za',
])

const LOCAL_PART_PATTERN = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/
const DOMAIN_LABEL_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/

export function isValidEmail(value) {
  if (
    typeof value !== 'string' ||
    value !== value.trim() ||
    /\s/.test(value) ||
    value.length > 160
  ) return false

  const atIndex = value.indexOf('@')
  if (atIndex <= 0 || atIndex !== value.lastIndexOf('@')) return false

  const localPart = value.slice(0, atIndex)
  const domain = value.slice(atIndex + 1)
  if (
    localPart.length > 64 ||
    !LOCAL_PART_PATTERN.test(localPart) ||
    domain.length > 253
  ) {
    return false
  }

  const labels = domain.split('.')
  if (
    labels.length < 2 ||
    labels.some((label) => label.length > 63 || !DOMAIN_LABEL_PATTERN.test(label))
  ) {
    return false
  }

  const topLevelDomain = labels[labels.length - 1]
  return (
    /^[A-Za-z]{2,}$/.test(topLevelDomain) &&
    SUPPORTED_TOP_LEVEL_DOMAINS.has(topLevelDomain.toLowerCase())
  )
}
