// Keep offsets in the rendered text nodes. A passage can span several inline
// elements, and finding it by string matching would confuse repeated phrases.
export function readingMap(article) {
  const fragments = []
  const runs = []
  const starts = new WeakMap()
  let length = 0
  function newline() {
    if (length && !fragments.at(-1).endsWith('\n')) {
      fragments.push('\n')
      length++
    }
  }
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.length) return
      starts.set(node, length)
      runs.push({ node, start: length })
      fragments.push(node.data)
      length += node.length
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return
    const block = node.tagName === 'BR' || !['inline', 'inline-block', 'contents'].includes(style.display)
    if (block) newline()
    for (const child of node.childNodes) visit(child)
    if (block) newline()
  }
  visit(article)

  const text = fragments.join('')
  const parts = []
  for (const line of text.matchAll(/[^\n]+/g)) {
    let start = line.index
    const end = start + line[0].length
    while (start < end) {
      if (/\s/.test(text[start])) {
        start++
        continue
      }
      let cut = end
      if (end - start > 160) {
        const sample = text.slice(start, start + 161)
        const sentence = Math.max(...['. ', '? ', '! '].map((sep) => sample.lastIndexOf(sep)))
        const space = sample.lastIndexOf(' ')
        const limit = /[\uD800-\uDBFF]/.test(sample[159]) ? 159 : 160
        cut = start + (sentence >= 0 ? sentence + 1 : space > 0 ? space : limit)
      }
      parts.push({ start, text: text.slice(start, cut).trimEnd() })
      start = cut
    }
  }

  function runAt(position) {
    let low = 0,
      high = runs.length
    while (low + 1 < high) {
      const mid = Math.floor((low + high) / 2)
      if (runs[mid].start <= position) low = mid
      else high = mid
    }
    return runs[low]
  }

  function range(start, end) {
    const first = runAt(start),
      last = runAt(end - 1)
    const result = document.createRange()
    result.setStart(first.node, start - first.start)
    result.setEnd(last.node, end - last.start)
    return result
  }

  function selectionStart() {
    const selection = window.getSelection()
    if (!selection?.rangeCount || selection.isCollapsed) return null
    const selected = selection.getRangeAt(0)
    if (!article.contains(selected.commonAncestorContainer)) return null
    const start = starts.get(selected.startContainer)
    let at =
      start === undefined
        ? runs.find(({ node }) => selected.intersectsNode(node))?.start
        : start + selected.startOffset
    if (at === undefined) return null
    while (at < text.length && /\s/.test(text[at])) at++
    const index = parts.findIndex((p) => p.start + p.text.length > at)
    if (index < 0 || !selected.toString().trim()) return null
    return { index, offset: Math.max(0, at - parts[index].start) }
  }

  return { parts, range, selectionStart }
}

export function markPassage(range, player, follow) {
  const element = range.startContainer.parentElement
  if (CSS.highlights) CSS.highlights.set('passage', new Highlight(range))
  else element.setAttribute('data-reading', '')

  if (follow && window.getSelection()?.isCollapsed) {
    const surface = player.closest('.surface')
    const top = player.getBoundingClientRect().bottom + 12
    const bottom = surface.getBoundingClientRect().bottom - 12
    const box = range.getBoundingClientRect()
    if (box.top < top || box.bottom > bottom) {
      surface.scrollTop += box.top - top - Math.max(0, (bottom - top - box.height) / 3)
    }
  }
  return () => {
    CSS.highlights?.delete('passage')
    element.removeAttribute('data-reading')
  }
}
