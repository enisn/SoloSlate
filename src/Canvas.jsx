import { AskAgent, Prompt } from './Prompts'
import { canvasColor, canvasPresets, defaultCanvasColor, hexPattern } from '../server/canvas-colors.js'
import React, { useState, useRef, useEffect } from 'react'
import {
  Plus,
  Link2,
  Minus,
  Maximize,
  GripHorizontal,
  SquarePen,
  FileText,
  X,
  Waypoints,
} from 'lucide-react'
import { useProject, Dialog, DocumentSelect, request, go, href, Obsidian, ExportSnapshot } from './common'
const uid = () => crypto.randomUUID().replaceAll('-', '').slice(0, 16)
const persist = (canvas, data) => request('canvases', { key: canvas.key, rev: canvas.rev, data })
export function NewCanvas() {
  const [name, set] = useState('')
  async function save() {
    const { key } = await request('canvases', { data: { name } })
    return () => go('canvas', key)
  }
  return (
    <Dialog
      title="New canvas"
      submit="Create canvas"
      save={save}
      alternative={<Prompt alternative action="createCanvas" name={name} />}
    >
      <label>
        Canvas name
        <input
          required
          data-focus
          maxLength={160}
          value={name}
          placeholder="e.g. Architecture"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <small>Saved as a JSON Canvas file in .soloslate/Canvases/.</small>
    </Dialog>
  )
}
function colorChoice(value) {
  if (value === undefined) return ''
  if (!canvasColor(value)) return 'keep'
  return value.startsWith('#') ? 'custom' : value
}

function NodeEditor({ canvas, node }) {
  const initialColor = colorChoice(node.color)
  const [draft, set] = useState(node),
    [choice, choose] = useState(initialColor),
    [hex, setHex] = useState(initialColor === 'custom' ? node.color : ''),
    [remove, ask] = useState(false)
  const edit = (patch) => set({ ...draft, ...patch })
  const exists = !!node.id
  async function save() {
    const data = structuredClone(canvas.data)
    if (remove) {
      data.nodes = data.nodes.filter((n) => n.id !== node.id)
      data.edges = data.edges.filter((e) => e.fromNode !== node.id && e.toNode !== node.id)
    } else {
      const next = { ...draft }
      if (!choice) delete next.color
      else if (choice !== 'keep') next.color = choice === 'custom' ? hex : choice
      if (exists) data.nodes[data.nodes.findIndex((n) => n.id === node.id)] = next
      else data.nodes.push({ ...next, id: uid() })
    }
    await persist(canvas, data)
  }
  return (
    <Dialog
      title={
        remove
          ? 'Remove node and its connections?'
          : exists
            ? 'Edit node'
            : node.type === 'file'
              ? 'Add document'
              : 'Add text'
      }
      save={save}
      submit={remove ? 'Confirm removal' : exists ? 'Save changes' : 'Add node'}
      footer={
        exists && (
          <button type="button" className="danger plain" onClick={() => ask(!remove)}>
            {remove ? 'Keep' : 'Remove'}
          </button>
        )
      }
    >
      {remove ? (
        <p>Linked files will stay on disk.</p>
      ) : (
        <>
          {node.type === 'file' ? (
            <DocumentSelect value={draft.file || ''} setValue={(file) => edit({ file })} />
          ) : node.type === 'text' ? (
            <label>
              Text
              <textarea
                data-focus
                rows={5}
                required
                value={draft.text || ''}
                onChange={(e) => edit({ text: e.target.value })}
              />
            </label>
          ) : null}
          <div className="row pair">
            <label>
              Color
              <select value={choice} onChange={(e) => choose(e.target.value)}>
                {initialColor === 'keep' && <option value="keep">Keep existing value</option>}
                <option value="">None</option>
                {canvasPresets.map(({ name }, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
                <option value="custom">Custom hex</option>
              </select>
            </label>
            {choice === 'custom' && (
              <label>
                Hex color
                <input
                  required
                  pattern={hexPattern}
                  placeholder="#rrggbb"
                  title="Enter # followed by six hexadecimal digits"
                  value={hex}
                  onChange={(e) => setHex(e.target.value)}
                />
              </label>
            )}
          </div>
          <div className="row pair">
            {['x', 'y', 'width', 'height'].map((k) => (
              <label key={k}>
                {k}
                <input
                  type="number"
                  required
                  min={k.length > 1 ? 1 : undefined}
                  value={draft[k]}
                  onChange={(e) => edit({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
        </>
      )}
    </Dialog>
  )
}
function endpoint(n, side) {
  const dx = { left: 0, right: 1, top: 0.5, bottom: 0.5 },
    dy = { left: 0.5, right: 0.5, top: 0, bottom: 1 }
  return [n.x + n.width * dx[side], n.y + n.height * dy[side]]
}
function curve(e, a, b) {
  const dx = b.x + b.width / 2 - a.x - a.width / 2,
    dy = b.y + b.height / 2 - a.y - a.height / 2
  const [s, t] =
    Math.abs(dx) > Math.abs(dy)
      ? dx > 0
        ? ['right', 'left']
        : ['left', 'right']
      : dy > 0
        ? ['bottom', 'top']
        : ['top', 'bottom']
  const from = e.fromSide || s,
    to = e.toSide || t
  const p = endpoint(a, from),
    q = endpoint(b, to)
  const offset = ([x, y], side) => [
    x + (side === 'right' ? 60 : side === 'left' ? -60 : 0),
    y + (side === 'top' ? -60 : side === 'bottom' ? 60 : 0),
  ]
  return 'M ' + p + ' C ' + offset(p, from) + ' ' + offset(q, to) + ' ' + q
}
function nodeProps(node, active) {
  const { x, y, width, height, type } = node
  const color = canvasColor(node.color)
  return {
    className: 'node ' + type + (color ? ' colored' : '') + (active ? ' active' : ''),
    style: { left: x, top: y, width, height, '--node-color': color },
  }
}

export function Canvas({ canvas }) {
  const { setModal, state, refresh, report } = useProject()
  const view = useRef(),
    gesture = useRef()
  const [cam, set] = useState({ x: 0, y: 0, z: 1 }),
    [preview, move] = useState(null),
    [from, connect] = useState(null)
  const data = canvas?.data
  const nodes = data?.nodes.map((n) => (n.id === preview?.id ? preview : n)) || []
  const find = (id) => nodes.find((n) => n.id === id)
  const box = () => view.current.getBoundingClientRect()
  function fit() {
    if (!nodes.length) return set({ x: 0, y: 0, z: 1 })
    const left = Math.min(...nodes.map((n) => n.x)),
      top = Math.min(...nodes.map((n) => n.y))
    const w = Math.max(...nodes.map((n) => n.x + n.width)) - left,
      h = Math.max(...nodes.map((n) => n.y + n.height)) - top
    const area = box(),
      z = Math.min(1, (area.width - 48) / w, (area.height - 48) / h)
    set({ x: (area.width - w * z) / 2 - left * z, y: (area.height - h * z) / 2 - top * z, z })
  }
  useEffect(() => {
    if (canvas) fit()
  }, [canvas?.key])
  if (!canvas) return <div className="empty">Canvas unavailable</div>
  const strokes = data.edges.map((e) => canvasColor(e.color) || defaultCanvasColor)
  async function commit(next, origin = canvas) {
    try {
      await persist(origin, next)
      await refresh()
    } catch (e) {
      report(e.message)
    }
  }
  function zoom(ratio) {
    const z = Math.max(0.08, Math.min(2.5, cam.z * ratio)),
      { width, height } = box()
    set({
      x: width / 2 - ((width / 2 - cam.x) * z) / cam.z,
      y: height / 2 - ((height / 2 - cam.y) * z) / cam.z,
      z,
    })
  }
  function add(type) {
    const { width, height } = box()
    let x = Math.round((width / 2 - cam.x) / cam.z - 116),
      y = Math.round((height / 2 - cam.y) / cam.z - 70)

    const gap = (left, top) =>
      !nodes.some(
        (n) =>
          left < n.x + n.width + 32 && left + 264 > n.x && top < n.y + n.height + 32 && top + 172 > n.y,
      )
    if (!gap(x, y)) {
      const space = [
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
        [1, -1],
        [-1, 1],
        [1, 1],
        [-1, -1],
      ]
        .map(([a, b]) => [x + a * 295, y + b * 195])
        .find(
          ([a, b]) =>
            gap(a, b) &&
            a * cam.z + cam.x >= 0 &&
            b * cam.z + cam.y >= 0 &&
            (a + 232) * cam.z + cam.x <= width &&
            (b + 140) * cam.z + cam.y <= height,
        )
      if (space) [x, y] = space
      else
        while (nodes.some((n) => Math.abs(n.x - x) < 30 && Math.abs(n.y - y) < 30)) {
          x += 44
          y += 48
        }
    }
    setModal(<NodeEditor canvas={canvas} node={{ x, y, width: 232, height: 140, type }} />)
  }
  function start(e, node) {
    if (e.button !== 0 || e.target.closest('button,a')) return
    e.stopPropagation()
    view.current.setPointerCapture(e.pointerId)
    gesture.current = { canvas, node, cam, x: e.clientX, y: e.clientY }
  }
  function drag(e) {
    const g = gesture.current
    if (!g) return
    const x = e.clientX - g.x,
      y = e.clientY - g.y
    if (!g.node) return set({ ...g.cam, x: g.cam.x + x, y: g.cam.y + y })
    g.moved = { ...g.node, x: g.node.x + Math.round(x / g.cam.z), y: g.node.y + Math.round(y / g.cam.z) }
    move(g.moved)
  }
  function end() {
    const g = gesture.current
    gesture.current = null
    move(null)
    if (g?.moved)
      commit(
        { ...g.canvas.data, nodes: g.canvas.data.nodes.map((n) => (n.id === g.node.id ? g.moved : n)) },
        g.canvas,
      )
  }
  function wire(id) {
    if (!from) return connect(id)
    if (from !== id && find(from))
      commit({ ...data, edges: [...data.edges, { id: uid(), fromNode: from, toNode: id }] })
    connect(null)
  }
  return (
    <section className="canvas-page">
      <div className="heading">
        <div>
          <h1>{canvas.name}</h1>
          <div className="filepath">{canvas.ref}</div>
        </div>
        <div className="row wrap">
          <AskAgent action="canvas" file={canvas.ref} />
          <Obsidian file={canvas.ref} />
          <ExportSnapshot type="canvas" itemKey={canvas.key} file={canvas.ref} />
          <button onClick={() => add('file')}>
            <FileText /> Add file
          </button>
          <button className="primary" onClick={() => add('text')}>
            <Plus /> Add text
          </button>
        </div>
      </div>
      <div
        className="viewport"
        ref={view}
        onPointerDown={(e) => start(e, null)}
        onPointerMove={drag}
        onPointerUp={end}
        onPointerCancel={() => {
          gesture.current = null
          move(null)
        }}
        style={{
          backgroundPosition: cam.x + 'px ' + cam.y + 'px',
          backgroundSize: 20 * cam.z + 'px ' + 20 * cam.z + 'px',
        }}
      >
        {!nodes.length && (
          <div className="empty">
            <Waypoints size={44} />
            <h2>Start with a file or an idea</h2>
            <p>Drag nodes to arrange them. Use the link buttons to connect two nodes.</p>
          </div>
        )}
        <div
          className="world"
          style={{ transform: 'translate(' + cam.x + 'px,' + cam.y + 'px) scale(' + cam.z + ')' }}
        >
          <svg className="wires">
            <defs>
              {[...new Set(strokes)].map((stroke) => (
                <marker
                  key={stroke}
                  id={'arrow-' + stroke.slice(1)}
                  orient="auto"
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                >
                  <path fill={stroke} d="M0 0 L6 3 L0 6 Z" />
                </marker>
              ))}
            </defs>
            {data.edges.map((e, i) => (
              <path
                key={e.id}
                d={curve(e, find(e.fromNode), find(e.toNode))}
                stroke={strokes[i]}
                strokeWidth="2.5"
                fill="none"
                markerEnd={e.toEnd === 'none' ? undefined : 'url(#arrow-' + strokes[i].slice(1) + ')'}
              />
            ))}
          </svg>
          {data.edges.map((e, i) => {
            const a = find(e.fromNode),
              b = find(e.toNode)
            return (
              <button
                key={e.id}
                className="edge"
                style={{
                  left: (a.x + a.width / 2 + b.x + b.width / 2) / 2,
                  top: (a.y + a.height / 2 + b.y + b.height / 2) / 2,
                }}
                title="Remove connection"
                aria-label="Remove connection"
                onClick={() => commit({ ...data, edges: data.edges.filter((k) => k.id !== e.id) })}
              >
                {e.label || <X size={12} />}
              </button>
            )
          })}
          {nodes.map((n) => (
            <div key={n.id} {...nodeProps(n, from === n.id)} onPointerDown={(e) => start(e, n)}>
              <header>
                <GripHorizontal />
                <span className="grow" />
                <button
                  className="icon"
                  title="Edit node"
                  aria-label="Edit node"
                  onClick={() => setModal(<NodeEditor canvas={canvas} node={n} />)}
                >
                  <SquarePen size={15} />
                </button>
                <button
                  className="icon"
                  title="Connect node"
                  aria-label="Connect node"
                  aria-pressed={from === n.id}
                  onClick={() => wire(n.id)}
                >
                  <Link2 size={16} />
                </button>
              </header>
              {n.type === 'file' ? (
                <a draggable={false} href={href('doc', n.file)}>
                  {state.docs.find((d) => d.path === n.file)?.title || n.file}
                  <span className="filepath">{n.file}</span>
                </a>
              ) : (
                <span>{String(n.text || n.url || n.label || '')}</span>
              )}
            </div>
          ))}
        </div>
        <div className="zoom">
          <button aria-label="Zoom out" className="icon" onClick={() => zoom(0.8)}>
            <Minus />
          </button>
          {Math.round(cam.z * 100)}%
          <button aria-label="Zoom in" className="icon" onClick={() => zoom(1.25)}>
            <Plus />
          </button>
          <button aria-label="Fit canvas" title="Fit canvas" className="icon" onClick={fit}>
            <Maximize />
          </button>
        </div>
        {from && (
          <button className="connect" onClick={() => connect(null)}>
            Pick another link button <X />
          </button>
        )}
      </div>
    </section>
  )
}
