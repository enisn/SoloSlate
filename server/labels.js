// Board labels are plain trailing hashtags. Keep this module browser-safe.
export function validLabel(name) {
  return (
    typeof name === 'string' &&
    /^[\p{L}\p{M}\p{N}_-]+(?:\/[\p{L}\p{M}\p{N}_-]+)*$/u.test(name) &&
    !/^\p{N}+$/u.test(name)
  )
}
export const labelKey = (name) => name.normalize('NFC').toLowerCase()

export function distinctLabels(names) {
  const byKey = new Map()
  for (const name of names) {
    const key = labelKey(name)
    if (!byKey.has(key)) byKey.set(key, name)
  }
  return [...byKey.values()]
}

// Take only a suffix of whole tags. A path in brackets, an issue number,
// internal hashes and a tag used as the entire title stay intact.
export function splitLabels(value) {
  const labels = []
  let head = value.trimEnd()
  while (head) {
    let start = head.length
    while (start && head[start - 1] !== ' ' && head[start - 1] !== '\t') start--
    if (!start || head[start] !== '#' || !validLabel(head.slice(start + 1))) break
    const before = head.slice(0, start).trimEnd()
    if (!before) break
    labels.push(head.slice(start + 1))
    head = before
  }
  return labels.length ? { head, labels: distinctLabels(labels.reverse()) } : { head: value }
}

// A literal final tag in a text title is escaped in Markdown, including
// existing backslashes. Only touch that last word, never link targets.
export function literalTitle(value, encode) {
  const start = Math.max(value.lastIndexOf(' '), value.lastIndexOf('\t')) + 1
  if (!start) return value
  const last = value.slice(start)
  const hash = last.indexOf('#')
  if (hash < 0 || !/^\\*$/.test(last.slice(0, hash)) || !validLabel(last.slice(hash + 1))) return value
  return value.slice(0, start) + (encode ? '\\' + last : last.replace(/^\\/, ''))
}
