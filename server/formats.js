import { distinctLabels, literalTitle, splitLabels } from './labels.js'
import YAML from 'yaml'
import { check, relative } from './files.js'

export function parseBoard(text) {
  const lines = text.replaceAll('\r\n', '\n').split('\n')
  check(lines.shift() === '---' && lines.includes('---'), 'Expected board frontmatter')
  const meta = YAML.parse(lines.splice(0, lines.indexOf('---')).join('\n'), { maxAliasCount: 0 })
  lines.shift()
  check(meta?.['kanban-plugin'] === 'board', 'Missing kanban-plugin property')
  const columns = []
  // Only the lines on disk are authoritative. Recompute locations after every save.
  let lineNumber = text.split('\n').length - lines.length
  for (const line of lines) {
    lineNumber++
    if (!line.trim() && !line.startsWith('    ')) continue
    if (line.startsWith('## ')) {
      columns.push({ name: line.slice(3), cards: [] })
      continue
    }
    const cards = columns.at(-1)?.cards
    if (cards?.length && line.startsWith('    ')) {
      const card = cards.at(-1)
      card.body = card.body !== undefined ? card.body + '\n' + line.slice(4) : line.slice(4)
      continue
    }
    const match = /^- \[([ xX])\] (.+)$/.exec(line)
    check(cards && match, 'Unsupported board Markdown. Edit the source file to resolve it.')
    const { head, labels } = splitLabels(match[2])
    const wiki = /^\[\[(.+)\]\]$/.exec(head)
    const link = /^\[file\]\(<\.\.\/\.\.\/(.+)>\)$/.exec(head)
    const card = wiki
      ? { ref: wiki[1] }
      : link
        ? { ref: decodeURIComponent(link[1]) }
        : { title: literalTitle(head, false).replace(/^\\(?=\[|\\)/, '') }
    if (labels) card.labels = labels
    if (match[1] !== ' ') card.checked = true
    cards.push({ ...card, line: lineNumber })
  }
  return { version: 1, name: meta.title, meta, columns }
}
export function boardText(data) {
  const meta = { ...data.meta, 'kanban-plugin': 'board', title: data.name }
  const lines = ['---', YAML.stringify(meta, { lineWidth: 0 }).trimEnd(), '---']
  for (const col of data.columns) {
    check(!/[\n\r]/.test(col.name), 'Column names must fit on one line')
    lines.push('', '## ' + col.name, '')
    for (const card of col.cards) {
      let value
      if (card.ref) {
        value = /[\[\]#|^]/.test(card.ref)
          ? '[file](<../../' + card.ref.split('/').map(encodeURIComponent).join('/') + '>)'
          : '[[' + card.ref + ']]'
      } else {
        check(!/[\n\r]/.test(card.title), 'Card titles must fit on one line')
        value = literalTitle(card.title, true).replace(/^(?=\[|\\)/, '\\')
      }
      if (card.labels?.length)
        value += distinctLabels(card.labels)
          .map((name) => ' #' + name)
          .join('')
      lines.push('- [' + (card.checked ? 'x' : ' ') + '] ' + value)
      if (card.body) for (const line of card.body.split('\n')) lines.push('    ' + line)
    }
  }
  return lines.join('\n') + '\n'
}

export function validateCanvas(data) {
  const nodes = data?.nodes ?? [],
    edges = data?.edges ?? []
  check(
    data && typeof data === 'object' && !Array.isArray(data) && Array.isArray(nodes) && Array.isArray(edges),
    'Invalid JSON Canvas',
  )
  const ids = new Set()
  for (const n of nodes) {
    check(
      n &&
        typeof n.id === 'string' &&
        n.id &&
        !ids.has(n.id) &&
        ['text', 'file', 'link', 'group'].includes(n.type),
      'Invalid canvas node',
    )
    check(
      [n.x, n.y, n.width, n.height].every(Number.isSafeInteger) && n.width > 0 && n.height > 0,
      'Invalid canvas geometry',
    )
    if (n.type === 'file') check(relative(n.file), 'Expected a project file')
    if (n.type === 'text') check(typeof n.text === 'string', 'Missing text')
    ids.add(n.id)
  }
  const seen = new Set()
  for (const e of edges) {
    check(
      e &&
        (e.label === undefined || typeof e.label === 'string') &&
        typeof e.id === 'string' &&
        !seen.has(e.id) &&
        ids.has(e.fromNode) &&
        ids.has(e.toNode),
      'Invalid connection',
    )
    seen.add(e.id)
  }
  return { ...data, nodes, edges }
}
