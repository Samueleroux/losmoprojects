export function isValidSheetUrl(url: string): boolean {
  return /https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9-_]+/.test(url)
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

export function validateUrlList(text: string): { valid: string[]; invalid: string[] } {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  const valid: string[] = []
  const invalid: string[] = []
  for (const line of lines) {
    if (isValidUrl(line)) valid.push(line)
    else invalid.push(line)
  }
  return { valid, invalid }
}

export function parseDate(v: string): string {
  if (!v) return v
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  m = v.match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (m) return `${m[1]}/${m[2]}/${m[3]}`
  return v
}
