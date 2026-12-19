import { distinctLabels, labelKey } from './labels.js'

function escape(value) {
  return typeof value === 'string'
    ? value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
    : ''
}
const filename = (ref) => ref.split(/[\\/]/).at(-1)

function fileLabel(ref, titles) {
  const title = titles.get(ref)
  const name = filename(ref)
  return title && title !== name ? title + ' · ' + name : name
}

function fileLink(ref, titles, anchors) {
  const id = anchors.get(ref)
  const label = escape(fileLabel(ref, titles))
  return id ? `<a class="attachment-link" href="#${escape(id)}">${label}</a>` : label
}

const controls = `
.view-tools {display:none;align-items:center;gap:8px;flex-wrap:wrap;margin:18px 0}
.view-tools :is(button,input,select) {border:1px solid #ccd0df;border-radius:8px;background:white;color:#202332;font:inherit;padding:8px 12px;min-height:44px;max-width:100%}
.view-tools button {cursor:pointer;min-width:44px}
.view-tools button:hover {background:#eeecff}
.view-tools :focus-visible,.lanes :focus-visible,.map:focus-visible {outline:3px solid #5549d9;outline-offset:1px}
@media screen {.view-tools.ready {display:flex}}
`

function boardControls() {
  const tools = document.querySelector('.view-tools')
  const search = tools.querySelector('input')
  const select = tools.querySelector('select')
  const lanes = document.querySelectorAll('.lane')
  function filter() {
    const query = search.value.trim().normalize().toLowerCase()
    let total = 0
    for (const lane of lanes) {
      let matches = 0
      for (const card of lane.querySelectorAll('.ticket')) {
        card.hidden =
          !card.textContent.normalize().toLowerCase().includes(query) ||
          (select.value && !card.dataset.tags.split(' ').includes(select.value))
        if (!card.hidden) matches++
      }
      lane.querySelector('.count').textContent = matches
      total += matches
    }
    tools.querySelector('output').textContent = total ? total + ' matching' : 'No matching cards'
  }
  search.oninput = select.onchange = filter
  for (const button of document.querySelectorAll('.ticket button')) {
    button.onclick = () =>
      button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') !== 'true')
    button.hidden = false
    button.click()
  }
  tools.classList.add('ready')
}
const boardCSS =
  controls +
  `
.lanes {display:flex;align-items:flex-start;gap:14px;overflow:auto;padding:4px 0 18px}
.lane {flex:1 0 min(290px,92%);background:#f4f5fa;border-radius:14px;padding:12px;overflow-wrap:anywhere}
.lane h2 {font-size:1.05rem;margin:2px 2px 12px}
.count,.original {color:#555d73;margin-left:8px;font-weight:400}
.original {display:none}
.ticket {padding:14px;background:white;border:1px solid #e4e6ee;border-radius:10px;margin-top:10px}
.ticket .tag {display:inline-block;background:#eeecff;color:#4438b7;padding:2px 7px;border-radius:6px;font-size:.85em;margin:10px 4px 0 0;max-width:100%}
.ticket button {display:block;color:#4438b7;font:inherit;cursor:pointer;padding:8px 0;border:0;background:none}
.ticket button[hidden] {display:none}
.ticket button:before {content:'▾ '}
.ticket button[aria-expanded=false]:before {content:'▸ '}
.ticket p {white-space:pre-wrap;margin:0;color:#454c64}
@media screen {.ticket button[aria-expanded=false] + p {display:none}}
@media print {
  .lanes,.ticket[hidden] {display:block;overflow:visible}
  .lane {background:none;padding:0;margin-bottom:18px}
  .lane h2 {break-after:avoid}
  .ticket {break-inside:avoid}
  .ticket button,.count {display:none}
  .original {display:inline}
}
`
function ticket({ checked, ref, title, body, labels = [] }, titles, anchors) {
  const tags = labels.map((name) => `<span class="tag">#${escape(name)}</span>`).join('')
  return `<div class="ticket" data-tags="${escape(labels.map(labelKey).join(' '))}">
  <strong><span role="img" aria-label="${checked ? 'Complete' : 'Open'}">${checked ? '☑' : '☐'}</span> ${ref ? fileLink(ref, titles, anchors) : escape(title)}</strong>
  ${tags ? '<div>' + tags + '</div>' : ''}
  ${body ? '<button hidden aria-expanded="true">Details</button><p>' + escape(body) + '</p>' : ''}</div>`
}
export function boardView({ columns }, titles = new Map(), anchors = new Map()) {
  if (!columns.length) return { html: '<p>No columns in this board.</p>', css: '', script: '' }
  const labels = distinctLabels(
    columns.flatMap((col) => col.cards.flatMap((card) => card.labels || [])),
  ).sort((a, b) => a.localeCompare(b))
  const options = labels
    .map((label) => `<option value="${escape(labelKey(label))}">#${escape(label)}</option>`)
    .join('')
  const lanes = columns
    .map(
      ({
        name,
        cards,
      }) => `<section class="lane"><h2>${escape(name)}<span class="count">${cards.length}</span><span class="original">${cards.length}</span></h2>
    ${cards.map((card) => ticket(card, titles, anchors)).join('') || '<small>No cards</small>'}</section>`,
    )
    .join('')
  return {
    html: `<div class="view-tools"><input type="search" placeholder="Search cards" aria-label="Search cards">
    <select aria-label="Filter by label" ${labels.length ? '' : 'hidden'}><option value="">All labels</option>${options}</select>
    <output></output></div><div class="lanes" tabindex="0" role="region" aria-label="Board columns">${lanes}</div>`,
    css: boardCSS,
    script: `(${boardControls})()`.replaceAll('\r\n', '\n'),
  }
}

function canvasControls() {
  const tools = document.querySelector('.view-tools')
  const map = document.querySelector('.map')
  const svg = map.querySelector('svg')
  const [minus, plus, fit] = tools.querySelectorAll('button')
  let scale = 1
  function zoom(next) {
    const ratio = next / scale
    const x = map.scrollLeft + map.clientWidth / 2
    const y = map.scrollTop + map.clientHeight / 2
    scale = next
    svg.style.setProperty('--size', scale * 100 + '%')
    map.scrollLeft = x * ratio - map.clientWidth / 2
    map.scrollTop = y * ratio - map.clientHeight / 2
    tools.querySelector('output').textContent = Math.round(scale * 100) + '%'
    minus.disabled = scale <= 1
    plus.disabled = scale >= 32
  }
  minus.onclick = () => zoom(Math.max(1, scale / 1.5))
  plus.onclick = () => zoom(Math.min(32, scale * 1.5))
  fit.onclick = () => zoom(1)
  map.onpointerdown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a')) return
    map.setPointerCapture(event.pointerId)
    map.onpointermove = (move) => {
      map.scrollLeft -= move.movementX
      map.scrollTop -= move.movementY
    }
  }
  map.onlostpointercapture = () => {
    map.onpointermove = null
  }
  tools.classList.add('ready')
  zoom(1)
}

const canvasCSS =
  controls +
  `
.map {height:60vh;overflow:auto;cursor:grab;user-select:none;border:1px solid #dcdfe9;border-radius:12px;background:radial-gradient(#dcdfe9 1px,transparent 1px) 0 0/18px 18px}
.map svg {display:block;width:var(--size,100%);height:var(--size,100%);max-width:none}
.map a {color:#202332;text-decoration:none;cursor:pointer}
.map .block {box-sizing:border-box;background:white;overflow:hidden;height:100%;padding:10px;border-radius:9px;border:2px solid var(--color);overflow-wrap:anywhere;white-space:pre-wrap;font-size:15px;line-height:1.4}
.map .group {background:#eeecff55;border-style:dashed}
.map a:is(:focus-visible,:hover) .block {background:#eeecff}
.map small {display:block;color:#5147b6;font-weight:600;text-transform:uppercase;margin-bottom:4px}
.map-list li {white-space:pre-wrap;overflow-wrap:anywhere;padding:6px}
.map-list li:target {background:#eeecff}
@media print {
  .map {height:auto;overflow:visible;break-inside:avoid}
  .map svg {width:100%;height:auto;max-height:130mm}
  .map-list li {break-inside:avoid}
  .map-list h2 {break-after:avoid}
}
`
function color(value) {
  const palette = ['#d25555', '#d67f32', '#b5961a', '#289664', '#2a99aa', '#9953cc']
  if (typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value)) return value
  return typeof value === 'string' && /^[1-6]$/.test(value) ? palette[Number(value) - 1] : '#8176db'
}

function endpoint(node, side, fallback) {
  const offsets = new Map([
    ['left', [-1, 0]],
    ['right', [1, 0]],
    ['top', [0, -1]],
    ['bottom', [0, 1]],
  ])
  const [dx, dy] = offsets.get(side) || fallback
  const x = node.x + (node.width * (1 + dx)) / 2
  const y = node.y + (node.height * (1 + dy)) / 2
  return [
    [x, y],
    [x + 60 * dx, y + 60 * dy],
  ]
}

function wire(edge, a, b) {
  const dx = b.x + b.width / 2 - a.x - a.width / 2
  const dy = b.y + b.height / 2 - a.y - a.height / 2
  const direction = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, dy > 0 ? 1 : -1]
  const [p, c] = endpoint(a, edge.fromSide, direction)
  const [q, d] = endpoint(
    b,
    edge.toSide,
    direction.map((v) => -v),
  )
  const start = edge.fromEnd === 'arrow' ? 'marker-start="url(#arrow)"' : ''
  const end = edge.toEnd !== 'none' ? 'marker-end="url(#arrow)"' : ''
  const mid = (i) => (p[i] + 3 * c[i] + 3 * d[i] + q[i]) / 8
  const label = edge.label
    ? `<text x="${mid(0)}" y="${mid(1)}" text-anchor="middle" stroke="white" stroke-width="5" paint-order="stroke">${escape(edge.label)}</text>`
    : ''
  return `<path d="M${p} C${c} ${d} ${q}" fill="none" stroke="${color(edge.color)}" stroke-width="2.5" ${start} ${end}/>${label}`
}

function nodeText(node, titles) {
  if (node.type === 'file') return escape(fileLabel(node.file, titles))
  if (node.type === 'link')
    return typeof node.url === 'string' && /^https?:\/\//i.test(node.url) ? escape(node.url) : 'Link omitted'
  return escape(node.type === 'text' ? node.text : node.label)
}

export function canvasView({ nodes, edges }, titles = new Map(), anchors = new Map()) {
  if (!nodes.length) return { html: '<p>No nodes in this canvas.</p>', css: '', script: '' }
  const index = new Map(nodes.map((n, i) => [n.id, i]))
  const left = Math.min(...nodes.map((n) => n.x)) - 64
  const top = Math.min(...nodes.map((n) => n.y)) - 64
  const width = Math.max(...nodes.map((n) => n.x + n.width)) - left + 64
  const height = Math.max(...nodes.map((n) => n.y + n.height)) - top + 64
  const lines = edges.map((e) => wire(e, nodes[index.get(e.fromNode)], nodes[index.get(e.toNode)])).join('')
  const blocks = nodes
    .map(
      (n, i) =>
        `<foreignObject x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}"><a href="#${n.type === 'file' && anchors.has(n.file) ? escape(anchors.get(n.file)) : 'node-' + i}"><div class="block ${n.type}" style="--color:${color(n.color)}"><small>${i + 1} · ${n.type}</small>${nodeText(n, titles)}</div></a></foreignObject>`,
    )
    .join('')
  const list = nodes
    .map(
      (n, i) =>
        `<li id="node-${i}"><strong>${n.type}</strong> · ${n.type === 'file' ? fileLink(n.file, titles, anchors) : nodeText(n, titles)}</li>`,
    )
    .join('')
  const connections = edges
    .map((e) => {
      const arrow = e.fromEnd === 'arrow' ? (e.toEnd === 'none' ? '←' : '↔') : e.toEnd === 'none' ? '—' : '→'
      return `<li>${index.get(e.fromNode) + 1} ${arrow} ${index.get(e.toNode) + 1}${e.label ? ' · ' + escape(e.label) : ''}</li>`
    })
    .join('')
  return {
    html: `<div class="view-tools"><button aria-label="Zoom out">−</button><button aria-label="Zoom in">+</button><button>Fit</button><output></output></div>
    <div class="map" tabindex="0" role="region" aria-label="Canvas overview">
    <svg viewBox="${left} ${top} ${width} ${height}">
    <defs><marker id="arrow" orient="auto-start-reverse" markerWidth="6" markerHeight="6" refX="5" refY="3"><path fill="#8176db" d="M0 0 L6 3 L0 6 Z"/></marker></defs>
    ${lines}${blocks}</svg></div>
    <div class="map-list"><h2>Nodes</h2><ol>${list}</ol>${connections ? '<h2>Connections</h2><ul>' + connections + '</ul>' : ''}</div>`,
    css: canvasCSS,
    script: `(${canvasControls})()`.replaceAll('\r\n', '\n'),
  }
}
