import { createHash } from 'node:crypto'
import { check, read, slug } from './files.js'
import { boardView, canvasView } from './snapshot-views.js'
import { documentView } from './snapshot-doc.js'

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

function renderItem(project, type, key) {
  check(['doc', 'board', 'canvas'].includes(type), 'Expected board, doc or canvas')
  check(typeof key === 'string' && key, 'Specify an item to export')
  const state = project.snapshot()
  if (type === 'doc') {
    const doc = state.docs.find((d) => d.path === key)
    check(doc, 'Document missing or excluded', 404)
    const text = read(project.root, key)
    check(text !== null, 'Document moved', 404)
    return { title: doc.title, ...documentView(project.root, doc, text, state.excluded) }
  }
  const titles = new Map(state.docs.map((doc) => [doc.path, doc.title]))
  if (type === 'board') {
    const board = state.boards.find((b) => b.key === key || b.ref === key)
    check(board, 'Board missing or invalid', 404)
    return { title: board.data.name, ...boardView(board.data, titles) }
  }
  const exact = state.canvases.find((c) => c.key === key)
  const matches = exact ? [exact] : state.canvases.filter((c) => c.name === key)
  check(matches.length <= 1, 'More than one canvas matches. Specify its project-relative path.')
  check(matches.length, 'Canvas missing or excluded', 404)
  return { title: matches[0].name, ...canvasView(matches[0].data, titles) }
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

async function pdf(html) {
  const { chromium } = await import('playwright-core')
  let browser
  const custom = process.env.CHROMIUM_PATH
  const options = custom
    ? [{ executablePath: custom }]
    : [
        {},
        { channel: 'chrome' },
        { channel: 'msedge' },
        ...(process.platform === 'linux'
          ? [{ executablePath: '/usr/bin/chromium' }, { executablePath: '/usr/bin/chromium-browser' }]
          : []),
      ]
  for (const option of options) {
    browser = await chromium.launch(option).catch(() => null)
    if (browser) break
  }
  check(
    browser,
    'PDF needs Chrome, Edge or Chromium. Set CHROMIUM_PATH to its executable or export HTML and print to PDF.',
    503,
  )
  try {
    const tab = await browser.newPage({ offline: true })
    await tab.emulateMedia({ media: 'print' })
    await tab.setContent(html)
    return await tab.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true })
  } finally {
    await browser.close()
  }
}

export async function exportSnapshot(project, type, key, format = 'html') {
  check(format === 'html' || format === 'pdf', 'Expected html or pdf')
  const time = captureTime(new Date())
  const item = renderItem(project, type, key)
  const html = page(type, item, time)
  return {
    filename: slug(item.title) + '_' + time.stamp + '.' + format,
    contentType: format === 'pdf' ? 'application/pdf' : 'text/html; charset=utf-8',
    bytes: format === 'pdf' ? await pdf(html) : Buffer.from(html),
  }
}
