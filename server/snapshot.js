import { createHash } from 'node:crypto'
import { check, digest, read, slug } from './files.js'
import { boardView, canvasView } from './snapshot-views.js'
import { documentView } from './snapshot-doc.js'
import { labelKey, validLabel } from './labels.js'
import { appendDocuments } from './snapshot-appendix.js'
import { renderBinary } from './snapshot-browser.js'

function captureTime(now) {
  const offset = -now.getTimezoneOffset()
  const pad = (n) => String(n).padStart(2, '0')
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time'
  const sign = offset < 0 ? '-' : '+'
  const hh = pad(Math.floor(Math.abs(offset) / 60)),
    mm = pad(Math.abs(offset) % 60)
  const local = new Date(now.getTime() + offset * 60000).toISOString().slice(0, 19)
  return {
    iso: now.toISOString(),
    zone,
    display: local.replace('T', ' ') + ' UTC' + sign + hh + ':' + mm + ' · ' + zone,
    stamp: local.replace('T', '_').replaceAll(':', '-') + sign + hh + mm,
  }
}

function renderItem(project, type, key, options) {
  check(['doc', 'board', 'canvas'].includes(type), 'Expected board, doc or canvas')
  check(typeof key === 'string' && key, 'Specify an item to export')
  check(options && typeof options === 'object' && !Array.isArray(options), 'Invalid snapshot options')
  const { label = '', details = true, documents = [] } = options
  check(label === '' || validLabel(label), 'Invalid label')
  check(
    typeof details === 'boolean' && (type === 'board' || (!label && details)),
    'Filters and details require a board',
  )
  check(
    Array.isArray(documents) && documents.every((ref) => typeof ref === 'string'),
    'Invalid document selection',
  )
  const state = project.snapshot()
  const docs = new Map(state.docs.map((doc) => [doc.path, doc]))
  function document(ref, anchor) {
    const doc = docs.get(ref)
    check(doc, 'Document missing or excluded', 404)
    const text = read(project.root, ref)
    check(text !== null, 'Document moved', 404)
    return { title: doc.title, ...documentView(project.root, doc, text, state.excluded, anchor) }
  }
  if (type === 'doc') {
    check(!documents.length, 'Document attachments require a board or canvas')
    return { view: document(key), links: [], count: 1 }
  }

  let title, data, refs, count
  if (type === 'board') {
    const board = state.boards.find((b) => b.key === key || b.ref === key)
    check(board, 'Board missing or invalid', 404)
    title = board.data.name
    const filter = labelKey(label)
    const columns = board.data.columns.map(({ name, cards }) => ({
      name,
      cards: cards
        .filter((card) => !filter || card.labels?.some((tag) => labelKey(tag) === filter))
        .map((card) => (details ? card : { ...card, body: undefined })),
    }))
    data = { columns }
    const cards = columns.flatMap((column) => column.cards)
    count = cards.length
    check(!filter || count, 'No cards match that label')
    refs = cards.map((card) => card.ref).filter(Boolean)
  } else {
    const exact = state.canvases.find((c) => c.key === key)
    const matches = exact ? [exact] : state.canvases.filter((c) => c.name === key)
    check(matches.length <= 1, 'More than one canvas matches. Specify its project-relative path.')
    check(matches.length, 'Canvas missing or excluded', 404)
    title = matches[0].name
    data = matches[0].data
    count = data.nodes.length
    refs = data.nodes.filter((node) => node.type === 'file').map((node) => node.file)
  }
  const visible = new Set(refs)
  const links = [...visible].map((path) => ({ path, available: docs.has(path) }))
  const titles = new Map(links.map(({ path }) => [path, docs.get(path)?.title]))
  const anchors = new Map()
  const attachments = []
  let size = 0
  for (const path of new Set(documents)) {
    check(visible.has(path), 'Select only documents linked from the exported items')
    const anchor = 'attachment-' + (attachments.length + 1)
    const item = document(path, anchor)
    size += Buffer.byteLength(item.html)
    check(size <= 32 * 1024 * 1024, 'Linked documents exceed 32 MiB. Select fewer documents.', 413)
    anchors.set(path, anchor)
    attachments.push({ path, ...item })
  }
  const render = type === 'board' ? boardView : canvasView
  const base = render(data, titles, anchors)
  const content = attachments.length ? appendDocuments(base, attachments) : base
  return { view: { title, ...content }, links, count }
}

function page(type, { title, html, css, script }, time) {
  const safeTitle = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  // Browsers normalize newlines before checking the inline script hash.
  script = script?.replaceAll('\r\n', '\n')
  const policy = script ? "'sha256-" + createHash('sha256').update(script).digest('base64') + "'" : "'none'"
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src ${policy}; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="generator" content="SoloSlate"><meta name="capturedAt" content="${time.iso}">
<meta name="timezone" content="${time.zone}"><title>${safeTitle} · SoloSlate snapshot</title>
<style>
*{box-sizing:border-box}
main{padding:0 clamp(1rem,4vw,4rem) 2rem}
body{margin:0;color:#17263b;background:#f7f9fc;font:16px/1.5 system-ui,sans-serif}
.snapshot-header{padding:1.4rem clamp(1rem,4vw,4rem);background:white;border-bottom:1px solid #dce3ed;overflow-wrap:anywhere}
.snapshot-header b{font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:#16665e}
.snapshot-header h1{font-size:clamp(1.4rem,3vw,2rem);line-height:1.2;margin:.45rem 0}
.snapshot-header time{font-size:.88rem;color:#46566d}
@page{size:${type === 'doc' ? 'A4 portrait' : 'A4 landscape'};margin:14mm}
@media print{main{padding:0}body{background:white;print-color-adjust:exact}.snapshot-header{padding:0 0 10pt;margin-bottom:10pt;break-after:avoid}}
${css}
</style></head>
<body><header class="snapshot-header"><b>SoloSlate · Read-only ${type === 'doc' ? 'document' : type} snapshot</b>
<h1>${safeTitle}</h1><time datetime="${time.iso}">Captured ${time.display}</time></header>
<main>${html}</main>${script ? '<script>' + script + '</script>' : ''}</body></html>`
}

function prepare(project, type, key, format, options) {
  check(['html', 'pdf', 'png'].includes(format), 'Expected html, pdf or png')
  const { view, links, count } = renderItem(project, type, key, options)
  const revision = digest(JSON.stringify([format, type, key, view]))
  return { view, links, count, revision }
}

export function previewSnapshot(project, type, key, format = 'html', options = {}) {
  const { view, ...summary } = prepare(project, type, key, format, options)
  return { ...summary, html: page(type, { ...view, script: '' }, captureTime(new Date())) }
}

export async function exportSnapshot(project, type, key, format = 'html', options = {}, expected) {
  const time = captureTime(new Date())
  const { view, revision, links } = prepare(project, type, key, format, options)
  check(
    expected === undefined || expected === revision,
    'Content changed. Refresh the preview before downloading.',
    409,
  )
  const html = page(type, view, time)
  return {
    filename: slug(view.title) + '_' + time.stamp + '.' + format,
    contentType: { pdf: 'application/pdf', png: 'image/png', html: 'text/html; charset=utf-8' }[format],
    bytes: format === 'html' ? Buffer.from(html) : await renderBinary(html, format),
    links,
  }
}
