import {
  arrange,
  bounds,
  contains,
  duplicate,
  snapDelta,
  translate,
  withContents,
} from './canvas-geometry.js'
import { CanvasTools } from './CanvasTools'
import { AskAgent, Prompt } from './Prompts'
import { InlineEditor, MarkdownBody, MarkdownField } from './Markdown'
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
  Undo2,
  Redo2,
  Type,
  Check,
} from 'lucide-react'
import { useProject, Dialog, DocumentSelect, request, go, href, Obsidian, ExportSnapshot } from './common'
const uid = () => crypto.randomUUID().replaceAll('-', '').slice(0, 16)
const nodeSize = { width: 232, height: 140 }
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

function NodeEditor({ canvas, node, saveCanvas }) {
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
      if (exists) {
        if (node.type === 'group') {
          const ids = withContents(data.nodes, new Set([node.id]))
          data.nodes = translate(data.nodes, ids, next.x - node.x, next.y - node.y)
        }
        data.nodes[data.nodes.findIndex((n) => n.id === node.id)] = next
      } else data.nodes.push({ ...next, id: uid() })
    }
    await saveCanvas(data)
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
// Moving the camera or a node should not reparse every Markdown body.
const NodeMarkdown = React.memo(MarkdownBody)

function TextNodeEditor({ draft, cam, stale, saveCanvas, onClose }) {
  const { node, canvas } = draft
  const [text, setText] = useState(node.text)
  async function save() {
    if (!text.trim()) throw Error('Enter text for this node.')
    if (text === node.text) return
    const id = node.id || uid()
    const nodes = node.id
      ? canvas.data.nodes.map((n) => (n.id === node.id ? { ...n, text } : n))
      : [...canvas.data.nodes, { ...node, id, text }]
    const edges = draft.link
      ? [...canvas.data.edges, { ...draft.link, id: uid(), toNode: id }]
      : canvas.data.edges
    await saveCanvas({ ...canvas.data, nodes, edges }, 'edit', canvas)
  }
  // Keep the expanded node readable at any zoom without changing the stored geometry.
  const color = canvasColor(node.color)
  return (
    <div
      className={'node text editing' + (color ? ' colored' : '')}
      style={{
        '--node-color': color,
        '--node-x': cam.x + node.x * cam.z + 'px',
        '--node-y': cam.y + node.y * cam.z + 'px',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <InlineEditor
        title={node.id ? 'Edit text' : 'Add text'}
        submit={node.id ? 'Save changes' : 'Add node'}
        save={save}
        refreshAfterSave={false}
        onClose={onClose}
        stale={stale}
      >
        <MarkdownField label="Text" value={text} onChange={setText} rows={6} />
      </InlineEditor>
    </div>
  )
}

function LabelEditor({ draft, cam, saveCanvas, onClose, stale }) {
  const { canvas, edge, group, position } = draft
  const entity = edge || group
  const name = group ? 'Group name' : 'Connection label'
  const [value, setValue] = useState(entity.label || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const input = useRef(null)
  useEffect(() => {
    input.current.select()
  }, [])
  async function save() {
    if (saving) return
    if (group && !group.id && !value.trim()) return onClose()
    if (entity.id !== undefined && value === (entity.label || '')) return onClose()
    const next = { ...entity }
    if (value.trim()) next.label = value.trim()
    else delete next.label
    const key = group ? 'nodes' : 'edges'
    const items = canvas.data[key].map((item) => (item.id === entity.id ? next : item))
    if (group && !group.id) items.unshift({ ...next, id: uid() })
    setSaving(true)
    try {
      await saveCanvas({ ...canvas.data, [key]: items }, 'edit', canvas)
      onClose()
    } catch (e) {
      setError(e.message)
      setSaving(false)
      input.current?.focus()
    }
  }
  return (
    <form
      className="inline-editor edge-editor"
      data-dirty={value !== (entity.label || '') || undefined}
      style={{
        '--label-x': cam.x + position.left * cam.z + 'px',
        '--label-y': cam.y + position.top * cam.z + 'px',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        if (e.target.closest('button')) e.preventDefault()
      }}
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !error && !stale) save()
      }}
      onKeyDown={(e) => {
        if (saving || e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          onClose()
        } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
          e.preventDefault()
          save()
        }
      }}
    >
      <div className="row">
        <input
          ref={input}
          autoFocus
          aria-label={name}
          placeholder={name}
          required={!!group && !group.id}
          readOnly={saving}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
        />
        <button className="icon primary" disabled={saving} aria-label="Save label" title="Save label (Enter)">
          <Check />
        </button>
        <button
          type="button"
          className="icon"
          disabled={saving}
          aria-label="Cancel"
          title="Cancel (Esc)"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      {(error || (stale && !saving)) && (
        <p role="alert" className="warning">
          {error || 'Canvas changed on disk. Copy your label before reopening.'}
        </p>
      )}
    </form>
  )
}

function endpoint(n, side) {
  const dx = { left: 0, right: 1, top: 0.5, bottom: 0.5 },
    dy = { left: 0.5, right: 0.5, top: 0, bottom: 1 }
  return [n.x + n.width * dx[side], n.y + n.height * dy[side]]
}
function facingSide(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'bottom' : 'top'
}
function dropSide(node, point, source) {
  const dx = (point.x - node.x) / node.width - 0.5
  const dy = (point.y - node.y) / node.height - 0.5
  // A drop in the center follows the source. Near the perimeter, follow the pointer.
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.2)
    return facingSide(source[0] - node.x - node.width / 2, source[1] - node.y - node.height / 2)
  return facingSide(dx, dy)
}
function curve(e, a, b) {
  const dx = b.x + b.width / 2 - a.x - a.width / 2,
    dy = b.y + b.height / 2 - a.y - a.height / 2
  const from = e.fromSide || facingSide(dx, dy),
    to = e.toSide || facingSide(-dx, -dy)
  const p = endpoint(a, from),
    q = endpoint(b, to)
  const offset = ([x, y], side) => [
    x + (side === 'right' ? 60 : side === 'left' ? -60 : 0),
    y + (side === 'top' ? -60 : side === 'bottom' ? 60 : 0),
  ]
  const c = offset(p, from),
    d = b.width ? offset(q, to) : q
  // Anchor the label at the midpoint of the cubic curve.
  const mid = (i) => (p[i] + 3 * c[i] + 3 * d[i] + q[i]) / 8
  return { p, q, from, to, path: 'M ' + p + ' C ' + c + ' ' + d + ' ' + q, left: mid(0), top: mid(1) }
}
function nodeProps(node, active) {
  const { x, y, width, height, type } = node
  const color = canvasColor(node.color)
  return {
    className: 'node ' + type + (color ? ' colored' : '') + (active ? ' active' : ''),
    style: { left: x, top: y, width, height, '--node-color': color },
  }
}

function resizeNode(node, corner, dx, dy) {
  const left = corner.endsWith('w')
  const top = corner.startsWith('n')
  // Keep the opposite corner fixed. Small imported nodes shouldn't jump to the minimum.
  const width = Math.max(Math.min(176, node.width), node.width + (left ? -dx : dx))
  const height = Math.max(Math.min(88, node.height), node.height + (top ? -dy : dy))
  return {
    ...node,
    width,
    height,
    x: left ? node.x + node.width - width : node.x,
    y: top ? node.y + node.height - height : node.y,
  }
}

const emptyHistory = { past: [], future: [] }

function useCanvasHistory(canvas, gesture, editing) {
  const { refresh, report } = useProject()
  const [history, setHistory] = useState(emptyHistory)
  const [busy, setBusy] = useState(false)
  const queued = useRef(null)
  const { past, future } = history.rev === canvas?.rev ? history : emptyHistory

  // Another writer's revision is never part of our undo chain.
  useEffect(() => {
    if (!busy && history.rev && history.rev !== canvas?.rev) setHistory(emptyHistory)
  }, [canvas?.rev, busy, history.rev])

  async function saveCanvas(next, action = 'edit', origin = canvas) {
    if (busy) throw Error('Wait for the current canvas change to finish saving.')
    setBusy(true)
    try {
      const { rev } = await persist(origin, next)
      if (rev === origin.rev) return
      setHistory({
        rev,
        past: action === 'undo' ? past.slice(0, -1) : [...past.slice(-49), origin.data],
        future: action === 'undo' ? [...future, origin.data] : action === 'redo' ? future.slice(0, -1) : [],
      })
      await refresh()
    } catch (error) {
      queued.current = null
      throw error
    } finally {
      setBusy(false)
    }
  }
  function commit(next, origin) {
    return saveCanvas(next, 'edit', origin).catch((e) => report(e.message))
  }
  function travel(action) {
    if (gesture.current) return
    // A shortcut can arrive just after pointer-up, before the move has reached disk.
    if (busy) {
      queued.current = action
      return
    }
    const next = (action === 'undo' ? past : future).at(-1)
    if (next) saveCanvas(next, action).catch((e) => report(e.message))
  }
  useEffect(() => {
    if (!busy && queued.current) {
      const action = queued.current
      queued.current = null
      travel(action)
    }
    if (!canvas || editing) return
    function keys(e) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.defaultPrevented ||
        e.isComposing ||
        e.target.closest('input, textarea, select, [contenteditable]') ||
        document.querySelector('dialog[open]')
      )
        return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      travel(key === 'y' || e.shiftKey ? 'redo' : 'undo')
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  return { busy, saveCanvas, commit, travel, canUndo: !busy && past.length, canRedo: !busy && future.length }
}

function useCanvasFullscreen() {
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    if (!fullscreen) return
    function sync() {
      if (!document.fullscreenElement) setFullscreen(false)
    }
    document.addEventListener('fullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      if (document.fullscreenElement === document.documentElement) {
        document.exitFullscreen().catch(() => {})
      }
    }
  }, [fullscreen])

  function toggleFullscreen() {
    setFullscreen(!fullscreen)
    if (!fullscreen && document.fullscreenEnabled) {
      // Keep dialogs, toasts and save errors visible. If denied, still fill the window.
      document.documentElement.requestFullscreen().catch(() => {})
    }
  }
  return { fullscreen, toggleFullscreen }
}

export function Canvas({ canvas: current }) {
  const { setModal, state } = useProject()
  const view = useRef(),
    gesture = useRef(),
    space = useRef(false)
  const [readOnly, lock] = useState(false)
  const { fullscreen, toggleFullscreen } = useCanvasFullscreen()
  const [panning, setPanning] = useState(false)
  const [snap, setSnap] = useState('')
  const [selection, select] = useState(new Set())
  const [edgeId, pickEdge] = useState(null)
  const [marquee, setMarquee] = useState(null)
  const [cam, set] = useState({ x: 0, y: 0, z: 1 }),
    [preview, move] = useState(null),
    [connection, setConnection] = useState(null),
    [draft, setDraft] = useState(null),
    [from, connect] = useState(null)
  const canvas = draft?.canvas || current
  const data = canvas?.data
  const { busy, saveCanvas, commit, travel, canUndo, canRedo } = useCanvasHistory(
    current,
    gesture,
    !!draft || readOnly,
  )
  const locked = busy || !!draft || readOnly
  function cancelGesture() {
    if (!gesture.current) return
    gesture.current = null
    setPanning(false)
    move(null)
    setConnection(null)
    setMarquee(null)
  }
  useEffect(() => {
    connect(null)
    if (gesture.current) cancelGesture()
  }, [canvas?.rev])
  const nodes = preview || data?.nodes || []
  const selected = nodes.filter((n) => selection.has(n.id))
  const edge = data?.edges.find((e) => e.id === edgeId)
  function choose(ids = new Set(), edge = null) {
    select(ids)
    pickEdge(edge)
    connect(null)
  }
  function deleteSelected() {
    if (locked || gesture.current) return
    if (edge) commit({ ...data, edges: data.edges.filter((e) => e.id !== edge.id) })
    else if (selected.length)
      commit({
        ...data,
        nodes: nodes.filter((n) => !selection.has(n.id)),
        edges: data.edges.filter((e) => !selection.has(e.fromNode) && !selection.has(e.toNode)),
      })
    choose()
  }
  function copySelected(dx = 32, dy = 32) {
    const copy = duplicate(data, selection, uid, dx, dy)
    commit(copy.data)
    choose(copy.selected)
  }
  function rename(group, trigger) {
    if (locked) return
    const position = { left: group.x + group.width / 2, top: group.y + 26 }
    setDraft({ canvas, group, position, trigger })
  }
  function createGroup(trigger) {
    const area = box()
    const rect = selected.length
      ? bounds(selected)
      : {
          x: Math.round((area.width / 2 - cam.x) / cam.z) - 180,
          y: Math.round((area.height / 2 - cam.y) / cam.z) - 110,
          width: 360,
          height: 220,
        }
    rename(
      { type: 'group', x: rect.x - 24, y: rect.y - 60, width: rect.width + 48, height: rect.height + 84 },
      trigger,
    )
  }
  useEffect(() => {
    if (!canvas) return
    function keys(e) {
      if (
        draft ||
        e.defaultPrevented ||
        e.isComposing ||
        document.querySelector('dialog[open]') ||
        e.target.closest('input, textarea, select, [contenteditable]')
      )
        return
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape') {
        if (gesture.current) cancelGesture()
        else if (fullscreen) toggleFullscreen()
        else choose()
      } else if (e.code === 'Space' && !mod && !e.target.closest('button,a')) {
        space.current = true
      } else if (gesture.current) return
      else if (mod && e.key.toLowerCase() === 'a') choose(new Set(nodes.map((n) => n.id)))
      else if (e.shiftKey && e.code === 'Digit1') fit()
      else if (e.shiftKey && e.code === 'Digit2' && selected.length) fit(selected)
      else if (locked) return
      else if (mod && e.key.toLowerCase() === 'd' && selected.length) copySelected()
      else if (['Delete', 'Backspace'].includes(e.key) && (edge || selected.length)) deleteSelected()
      else return
      e.preventDefault()
    }
    function release(e) {
      if (e.type === 'blur' || e.code === 'Space') space.current = false
      if (e.type === 'blur' && gesture.current) cancelGesture()
    }
    window.addEventListener('keydown', keys)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', keys)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', release)
    }
  })
  const find = (id) => nodes.find((n) => n.id === id)
  const box = () => view.current.getBoundingClientRect()
  function fit(items = nodes) {
    if (!items.length) return set({ x: 0, y: 0, z: 1 })
    const { x: left, y: top, width: w, height: h } = bounds(items)
    const area = box(),
      z = Math.min(1, (area.width - 48) / w, (area.height - 48) / h)
    set({ x: (area.width - w * z) / 2 - left * z, y: (area.height - h * z) / 2 - top * z, z })
  }
  useEffect(() => {
    if (!canvas) return
    fit()
    // Keep the same point centered through fullscreen and browser resizes.
    const viewport = view.current
    let previous = viewport.getBoundingClientRect()
    const observer = new ResizeObserver(() => {
      const next = viewport.getBoundingClientRect()
      const dx = (next.width - previous.width) / 2
      const dy = (next.height - previous.height) / 2
      previous = next
      if (dx || dy) set((cam) => ({ ...cam, x: cam.x + dx, y: cam.y + dy }))
    })
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [canvas?.key])
  function zoom(ratio, x = view.current.clientWidth / 2, y = view.current.clientHeight / 2) {
    set((current) => {
      const z = Math.max(0.08, Math.min(2.5, current.z * ratio))
      return { x: x - ((x - current.x) * z) / current.z, y: y - ((y - current.y) * z) / current.z, z }
    })
  }
  useEffect(() => {
    const viewport = view.current
    if (!viewport) return
    function wheel(e) {
      if (!(e.altKey || e.ctrlKey || e.metaKey || space.current)) {
        if (!e.deltaY || e.target.closest('.inline-editor, .node.editing')) return
        // Keep the wheel with an overflowing card even at either end of its scroll range.
        const content = e.target.closest('.node-content')
        if (content && content.scrollHeight > content.clientHeight) return
      }
      e.preventDefault()
      if (gesture.current || !e.deltaY) return
      const rect = viewport.getBoundingClientRect()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.height : 1
      const delta = Math.max(-120, Math.min(120, e.deltaY * unit))
      zoom(
        Math.exp(-delta * 0.002),
        e.clientX - rect.left - viewport.clientLeft,
        e.clientY - rect.top - viewport.clientTop,
      )
    }
    viewport.addEventListener('wheel', wheel, { passive: false })
    return () => viewport.removeEventListener('wheel', wheel)
  }, [canvas?.key])
  if (!canvas) return <div className="empty">Canvas unavailable</div>
  const strokes = data.edges.map((e) => canvasColor(e.color) || defaultCanvasColor)
  const curves = data.edges.map((e) => curve(e, find(e.fromNode), find(e.toNode)))
  function editText(node, trigger) {
    if (locked) return
    connect(null)
    setDraft({ canvas, node, trigger })
  }
  function canvasPoint(e) {
    const viewport = view.current
    const rect = viewport.getBoundingClientRect()
    const x = Math.round((e.clientX - rect.left - viewport.clientLeft - cam.x) / cam.z)
    const y = Math.round((e.clientY - rect.top - viewport.clientTop - cam.y) / cam.z)
    return { x, y }
  }
  function addTextAtPointer(e) {
    if (e.target !== e.currentTarget || locked || space.current || e.shiftKey) return
    editText({ type: 'text', text: '', ...canvasPoint(e), ...nodeSize }, e.currentTarget)
  }
  function editLabel(edge, position, trigger) {
    if (locked || gesture.current) return
    connect(null)
    setDraft({ canvas, edge, position, trigger })
  }
  function closeEditor() {
    setDraft(null)
    requestAnimationFrame(() => draft.trigger?.focus({ preventScroll: true }))
  }
  function add(type) {
    const { width, height } = box()
    let x = Math.round((width / 2 - cam.x) / cam.z - nodeSize.width / 2),
      y = Math.round((height / 2 - cam.y) / cam.z - nodeSize.height / 2)

    const gap = (left, top) =>
      !nodes.some(
        (n) =>
          left < n.x + n.width + 32 &&
          left + nodeSize.width + 32 > n.x &&
          top < n.y + n.height + 32 &&
          top + nodeSize.height + 32 > n.y,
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
            (a + nodeSize.width) * cam.z + cam.x <= width &&
            (b + nodeSize.height) * cam.z + cam.y <= height,
        )
      if (space) [x, y] = space
      else
        while (nodes.some((n) => Math.abs(n.x - x) < 30 && Math.abs(n.y - y) < 30)) {
          x += 44
          y += 48
        }
    }
    setModal(<NodeEditor canvas={canvas} saveCanvas={saveCanvas} node={{ x, y, ...nodeSize, type }} />)
  }
  function connectionAt(e, g) {
    const hit = document.elementFromPoint(e.clientX, e.clientY)
    const id = hit?.closest('[data-node-id]')?.dataset.nodeId
    const target = id && id !== g.node.id ? find(id) : null
    const point = canvasPoint(e)
    const link = { fromNode: g.node.id, fromSide: g.side }
    if (target) {
      link.toNode = target.id
      link.toSide = hit.dataset.side || dropSide(target, point, endpoint(g.node, g.side))
    }
    return {
      edge: link,
      blank: hit === view.current,
      point,
      path: curve(link, g.node, target || { ...point, width: 0, height: 0 }).path,
    }
  }
  function reconnect(e, end, path) {
    e.stopPropagation()
    if (locked || gesture.current || e.button !== 0) return
    const fixed = end === 'from' ? 'to' : 'from'
    e.currentTarget.setPointerCapture(e.pointerId)
    const g = {
      canvas,
      pointerId: e.pointerId,
      node: find(edge[fixed + 'Node']),
      side: path[fixed],
      end,
      original: edge,
    }
    gesture.current = g
    setConnection(connectionAt(e, g))
  }
  function start(e, node) {
    const middle = e.button === 1
    if (gesture.current || busy || draft || e.target.closest('.zoom')) return
    if (!middle && (e.button !== 0 || e.target.closest('button,a'))) return
    e.stopPropagation()
    e.preventDefault()
    view.current.focus({ preventScroll: true })
    const pan = middle || space.current
    if (pan) setPanning(true)
    const { corner, side } = pan || readOnly ? {} : e.target.dataset
    const target = corner || side ? e.target : e.currentTarget
    target.setPointerCapture(e.pointerId)
    const g = {
      canvas,
      node: pan ? null : node,
      cam,
      corner,
      side,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
    }
    gesture.current = g
    if (side) {
      choose()
      setConnection(connectionAt(e, g))
    } else if (!pan && node) {
      const ids = new Set(selection)
      if (e.shiftKey && !corner) {
        if (ids.has(node.id)) ids.delete(node.id)
        else ids.add(node.id)
        choose(ids)
        g.toggle = true
        return
      }
      g.selected = ids.has(node.id) ? ids : new Set([node.id])
      choose(g.selected)
      g.ids = withContents(nodes, g.selected)
      g.copy = e.altKey && !corner
      g.others = nodes.filter((n) => !g.ids.has(n.id))
      if (readOnly) g.node = null
    } else if (!pan && e.shiftKey) {
      g.origin = canvasPoint(e)
      g.previous = selection
    } else if (!pan) choose()
  }
  function drag(e) {
    const g = gesture.current
    if (g?.pointerId !== e.pointerId || g.toggle) return
    if (g.side) return setConnection(connectionAt(e, g))
    const x = e.clientX - g.x,
      y = e.clientY - g.y
    if (g.origin) {
      const point = canvasPoint(e)
      const rect = {
        x: Math.min(point.x, g.origin.x),
        y: Math.min(point.y, g.origin.y),
        width: Math.abs(point.x - g.origin.x),
        height: Math.abs(point.y - g.origin.y),
      }
      const ids = new Set(g.previous)
      for (const n of nodes) {
        if (!contains(rect, n)) continue
        if (ids.has(n.id)) ids.delete(n.id)
        else ids.add(n.id)
      }
      g.marquee = { rect, ids }
      setMarquee(g.marquee)
      return
    }
    if (!g.node) return set({ ...g.cam, x: g.cam.x + x, y: g.cam.y + y })
    if (!g.moved && Math.hypot(x, y) < 3) return
    let dx = Math.round(x / g.cam.z),
      dy = Math.round(y / g.cam.z)
    if (snap && !space.current) [dx, dy] = snapDelta(g.node, g.corner, dx, dy, snap, g.others, g.cam.z)
    g.delta = [dx, dy]
    const original = g.canvas.data.nodes
    g.moved = g.corner
      ? original.map((n) => (n.id === g.node.id ? resizeNode(n, g.corner, dx, dy) : n))
      : translate(original, g.ids, dx, dy)
    move(g.moved)
  }
  function end(e) {
    const g = gesture.current
    if (g?.pointerId !== e.pointerId) return
    gesture.current = null
    setPanning(false)
    if (g.marquee) {
      setMarquee(null)
      choose(g.marquee.ids)
      return
    }
    if (g.side) {
      setConnection(null)
      const { edge: link, blank, point } = connectionAt(e, g)
      if (g.original) {
        if (!link.toNode) return
        const replacement = { ...g.original, [g.end + 'Node']: link.toNode, [g.end + 'Side']: link.toSide }
        commit(
          {
            ...g.canvas.data,
            edges: g.canvas.data.edges.map((item) => (item.id === g.original.id ? replacement : item)),
          },
          g.canvas,
        )
      } else if (link.toNode) addEdge(g.canvas, link)
      else if (blank) {
        setDraft({
          canvas: g.canvas,
          node: { type: 'text', text: '', ...point, ...nodeSize },
          link,
          trigger: view.current,
        })
      }
      return
    }
    if (!g.moved) {
      if (g.node && !g.toggle && !g.corner && g.selected.size > 1) choose(new Set([g.node.id]))
      return
    }
    if (!g.delta.some(Boolean)) return move(null)
    if (g.copy) {
      move(null)
      copySelected(...g.delta)
    } else commit({ ...g.canvas.data, nodes: g.moved }, g.canvas).finally(() => move(null))
  }
  function addEdge(origin, edge) {
    const { data } = origin
    commit({ ...data, edges: [...data.edges, { id: uid(), ...edge }] }, origin)
  }
  function wire(id) {
    if (!from) return connect(id)
    if (from !== id && find(from)) addEdge(canvas, { fromNode: from, toNode: id })
    connect(null)
  }
  return (
    <section className="canvas-page" data-fullscreen={fullscreen || undefined}>
      <div className="heading">
        <div>
          <h1>{canvas.name}</h1>
          <div className="filepath">{canvas.ref}</div>
        </div>
        <div className="row wrap">
          <AskAgent action="canvas" file={canvas.ref} />
          <Obsidian file={canvas.ref} />
          <ExportSnapshot type="canvas" itemKey={canvas.key} file={canvas.ref} />
          <button disabled={locked} onClick={() => add('file')}>
            <FileText /> Add file
          </button>
          <button className="primary" disabled={locked} onClick={() => add('text')}>
            <Plus /> Add text
          </button>
        </div>
      </div>
      <CanvasTools
        fullscreen={fullscreen}
        toggleFullscreen={toggleFullscreen}
        readOnly={readOnly}
        toggleLock={() => {
          cancelGesture()
          connect(null)
          lock(!readOnly)
        }}
        disabled={busy || !!draft}
        snap={snap}
        setSnap={(mode) => {
          setSnap(mode)
          view.current.focus({ preventScroll: true })
        }}
        count={selected.length}
        edge={edge}
        updateEdge={(patch) =>
          commit({ ...data, edges: data.edges.map((e) => (e.id === edge.id ? { ...e, ...patch } : e)) })
        }
        group={createGroup}
        remove={deleteSelected}
        copy={() => copySelected()}
        arrange={(action) => commit({ ...data, nodes: arrange(nodes, selection, action) })}
        fit={() => fit(selected)}
        clear={() => choose()}
      />
      <div
        className="viewport"
        data-readonly={readOnly || undefined}
        data-panning={panning || undefined}
        ref={view}
        tabIndex={-1}
        onDoubleClick={addTextAtPointer}
        onPointerDownCapture={(e) => {
          // Start before node handles and wires can capture the middle button.
          if (e.button === 1) start(e, null)
        }}
        onPointerDown={(e) => start(e, null)}
        onPointerMove={drag}
        onPointerUp={end}
        onPointerCancel={(e) => {
          if (gesture.current?.pointerId === e.pointerId) cancelGesture()
        }}
        onLostPointerCapture={(e) => {
          if (gesture.current?.pointerId === e.pointerId) cancelGesture()
        }}
        style={{
          backgroundPosition: cam.x - 10 * cam.z + 'px ' + (cam.y - 10 * cam.z) + 'px',
          backgroundSize: 20 * cam.z + 'px ' + 20 * cam.z + 'px',
        }}
      >
        {!nodes.length && !draft && (
          <div className="empty">
            <Waypoints size={44} />
            <h2>Start with a file or an idea</h2>
            <p>
              {readOnly
                ? 'Read-only mode'
                : 'Double-click anywhere on the canvas to add text. Drag nodes to arrange them.'}
            </p>
          </div>
        )}
        <div
          className={connection ? 'world linking' : 'world'}
          style={{
            transform: 'translate(' + cam.x + 'px,' + cam.y + 'px) scale(' + cam.z + ')',
            '--grip-scale': 1 / cam.z,
          }}
        >
          <svg className="wires">
            <defs>
              <marker id="preview-arrow" orient="auto" markerWidth="6" markerHeight="6" refX="5" refY="3">
                <path fill="var(--accent)" d="M0 0 L6 3 L0 6 Z" />
              </marker>
              {[...new Set(strokes)].map((stroke) => (
                <marker
                  key={stroke}
                  id={'arrow-' + stroke.slice(1)}
                  orient="auto-start-reverse"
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
                d={curves[i].path}
                stroke={strokes[i]}
                strokeWidth="2.5"
                fill="none"
                markerStart={e.fromEnd === 'arrow' ? 'url(#arrow-' + strokes[i].slice(1) + ')' : undefined}
                markerEnd={e.toEnd === 'none' ? undefined : 'url(#arrow-' + strokes[i].slice(1) + ')'}
              />
            ))}
            {!locked && !connection && (
              <g className="wire-targets" strokeWidth={18 / cam.z}>
                {data.edges.map((edge, i) => (
                  <path
                    key={edge.id}
                    d={curves[i].path}
                    onPointerDown={(event) => {
                      if (!space.current) event.stopPropagation()
                    }}
                    data-active={edge.id === edgeId || undefined}
                    onClick={() => {
                      view.current.focus({ preventScroll: true })
                      choose(new Set(), edge.id)
                    }}
                    onDoubleClick={() => editLabel(edge, curves[i], view.current)}
                  >
                    <title>Double-click to edit label</title>
                  </path>
                ))}
              </g>
            )}
            {connection && (
              <path
                className="wire-preview"
                d={connection.path}
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeDasharray={connection.edge.toNode ? undefined : '6 4'}
                fill="none"
                markerEnd="url(#preview-arrow)"
              />
            )}
          </svg>
          {marquee && (
            <div
              className="selection-box"
              style={{
                left: marquee.rect.x,
                top: marquee.rect.y,
                width: marquee.rect.width,
                height: marquee.rect.height,
              }}
            />
          )}
          {edge &&
            !locked &&
            ['from', 'to'].map((end) => {
              const path = curves[data.edges.indexOf(edge)]
              const [left, top] = end === 'from' ? path.p : path.q
              return (
                <span
                  key={end}
                  className="wire-end"
                  data-end={end}
                  style={{ left, top }}
                  title="Drag to another node to reconnect"
                  onPointerDown={(e) => reconnect(e, end, path)}
                />
              )
            })}
          {data.edges.map((e, i) => (
            <div key={e.id} className="edge" style={{ left: curves[i].left, top: curves[i].top }}>
              <button
                className="edge-label"
                title={e.label || 'Edit connection label'}
                aria-label="Edit connection label"
                aria-description={e.label}
                disabled={locked}
                onClick={(event) => editLabel(e, curves[i], event.currentTarget)}
              >
                {e.label || <SquarePen size={14} />}
              </button>
              <button
                className="edge-options icon"
                aria-label="Connection options"
                title="Connection options"
                disabled={locked}
                onClick={() => choose(new Set(), e.id)}
              >
                •••
              </button>
              <button
                className="edge-remove icon danger"
                title="Remove connection"
                aria-label="Remove connection"
                disabled={locked}
                onClick={() => commit({ ...data, edges: data.edges.filter((k) => k.id !== e.id) })}
              >
                <X size={14} />
              </button>
            </div>
          ))}
          {nodes.map((n) => (
            <div
              key={n.id}
              {...nodeProps(n, from === n.id)}
              data-node-id={n.id}
              tabIndex={0}
              role="group"
              aria-keyshortcuts="Enter Shift+Enter"
              aria-label={(selection.has(n.id) ? 'Selected ' : '') + n.type + ' node'}
              data-selected={(marquee?.ids || selection).has(n.id) || undefined}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || e.key !== 'Enter') return
                e.preventDefault()
                const ids = e.shiftKey ? new Set(selection) : new Set()
                if (ids.has(n.id)) ids.delete(n.id)
                else ids.add(n.id)
                choose(ids)
              }}
              data-connected-side={
                connection?.edge.fromNode === n.id
                  ? connection.edge.fromSide
                  : connection?.edge.toNode === n.id
                    ? connection.edge.toSide
                    : undefined
              }
              hidden={draft?.node?.id === n.id}
              data-size={
                gesture.current?.corner && gesture.current.node.id === n.id && preview
                  ? n.width + ' × ' + n.height
                  : undefined
              }
              onPointerDown={(e) => start(e, n)}
              onDoubleClick={(e) => {
                if (n.type === 'text' && !e.target.closest('button,a,[data-corner],[data-side]'))
                  editText(n, e.currentTarget.querySelector('[data-edit-text]'))
              }}
            >
              <div className="node-content">
                <header>
                  <GripHorizontal />
                  {n.type === 'group' && (
                    <button
                      className="plain group-name"
                      disabled={locked}
                      title="Rename group"
                      onClick={(e) => rename(n, e.currentTarget)}
                    >
                      {String(n.label || 'Group')}
                    </button>
                  )}
                  <span className="grow" />
                  {n.type === 'text' && (
                    <button
                      className="icon"
                      data-edit-text
                      title="Edit text (or double-click the node)"
                      aria-label="Edit text"
                      disabled={locked}
                      onClick={(e) => editText(n, e.currentTarget)}
                    >
                      <Type size={16} />
                    </button>
                  )}
                  <button
                    className="icon"
                    title="Edit node"
                    aria-label="Edit node"
                    disabled={locked}
                    onClick={() => setModal(<NodeEditor canvas={canvas} saveCanvas={saveCanvas} node={n} />)}
                  >
                    <SquarePen size={15} />
                  </button>
                  <button
                    className="icon"
                    title="Connect node"
                    aria-label="Connect node"
                    aria-pressed={from === n.id}
                    disabled={locked}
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
                ) : n.type === 'text' ? (
                  <div className="markdown node-body">
                    <NodeMarkdown file={canvas.ref} text={n.text} />
                  </div>
                ) : (
                  n.type !== 'group' && <span>{String(n.text || n.url || n.label || '')}</span>
                )}
              </div>
              {!locked &&
                ['left', 'top', 'right', 'bottom'].map((side) => (
                  <span
                    key={side}
                    className="connection-handle"
                    data-side={side}
                    aria-hidden="true"
                    title="Drag to another node to connect"
                  />
                ))}
              {!locked &&
                ['nw', 'ne', 'sw', 'se'].map((corner) => (
                  <span
                    key={corner}
                    className="resize-handle"
                    data-corner={corner}
                    aria-hidden="true"
                    title="Drag to resize"
                  />
                ))}
            </div>
          ))}
        </div>
        {(draft?.edge || draft?.group) && (
          <LabelEditor
            draft={draft}
            cam={cam}
            stale={current?.rev !== canvas.rev}
            saveCanvas={saveCanvas}
            onClose={closeEditor}
          />
        )}
        {draft?.node && (
          <TextNodeEditor
            draft={draft}
            cam={cam}
            stale={current?.rev !== canvas.rev}
            saveCanvas={saveCanvas}
            onClose={closeEditor}
          />
        )}
        <div className="zoom" title="Scroll to zoom at the pointer">
          <button
            aria-label="Undo"
            aria-keyshortcuts="Control+z Meta+z"
            title="Undo (Ctrl/⌘ Z)"
            className="icon"
            disabled={readOnly || !!draft || !canUndo}
            onClick={() => travel('undo')}
          >
            <Undo2 />
          </button>
          <button
            aria-label="Redo"
            aria-keyshortcuts="Control+Shift+z Meta+Shift+z Control+y"
            title="Redo (Ctrl/⌘ Shift Z)"
            className="icon"
            disabled={readOnly || !!draft || !canRedo}
            onClick={() => travel('redo')}
          >
            <Redo2 />
          </button>
          <button aria-label="Zoom out" className="icon" onClick={() => zoom(0.8)}>
            <Minus />
          </button>
          {Math.round(cam.z * 100)}%
          <button aria-label="Zoom in" className="icon" onClick={() => zoom(1.25)}>
            <Plus />
          </button>
          <button aria-label="Fit canvas" title="Fit canvas" className="icon" onClick={() => fit()}>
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
