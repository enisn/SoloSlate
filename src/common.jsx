import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import {
  X,
  ExternalLink,
  FileText,
  Map,
  ListTodo,
  Layers3,
  BookOpen,
  Bot,
  SquarePen,
  PenTool,
  StickyNote,
  CircleCheck,
  Copy,
  Download,
} from 'lucide-react'
export const Context = createContext(null)
export const useProject = () => useContext(Context)
export const kinds = {
  Roadmaps: Map,
  Plans: ListTodo,
  Specs: Layers3,
  Overview: BookOpen,
  Agents: Bot,
  Skills: PenTool,
  Notes: StickyNote,
  Tasks: CircleCheck,
  Decisions: SquarePen,
}
export const href = (view, key = '') => '#' + view + (key ? '/' + encodeURIComponent(key) : '')
export const go = (...args) => {
  window.location.hash = href(...args)
}
export const pending = (n) => ['pending', 'clarifying'].includes(n.data.status)
async function fetchApi(path, body) {
  const response = await fetch(
    '/api/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-SoloSlate': '1' },
          body: JSON.stringify(body),
        }
      : {},
  )
  if (!response.ok) throw Error((await response.json()).error || 'Request failed')
  return response
}
export async function request(path, body) {
  return (await fetchApi(path, body)).json()
}
export function Tag({ kind }) {
  const Icon = kinds[kind] || FileText
  return (
    <span className={'tag ' + kind}>
      <Icon size={13} />
      {kind}
    </span>
  )
}
export function Progress({ doc }) {
  return doc?.total ? (
    <span className="progress">
      <progress max={doc.total} value={doc.done} />
      {doc.done}/{doc.total}
    </span>
  ) : null
}
export function CopyReference({ text, compact = false, message = 'Note reference copied' }) {
  const { notify, setModal } = useProject()
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      notify(message)
    } catch {
      setModal(
        <Dialog title="Copy reference">
          <label>
            Copy this reference manually
            <textarea
              readOnly
              data-focus
              rows={text.includes('\n') ? 5 : 2}
              value={text}
              onFocus={(e) => e.target.select()}
            />
          </label>
        </Dialog>,
      )
    }
  }
  return (
    <button
      type="button"
      aria-label="Copy reference"
      className={compact ? 'icon' : undefined}
      title={compact ? 'Copy reference' : undefined}
      onClick={copy}
    >
      <Copy size={compact ? 15 : 16} />
      {!compact && 'Copy reference'}
    </button>
  )
}

export function ExportSnapshot(props) {
  const { setModal } = useProject()
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => setModal(<SnapshotDialog {...props} />)}>
      <Download /> Export snapshot
    </button>
  )
}

function SnapshotDialog({ type, itemKey, file }) {
  const { notify } = useProject()
  const [format, setFormat] = useState('html')
  async function download() {
    const response = await fetchApi('export', { key: itemKey, data: { type, format } })
    const link = document.createElement('a')
    link.download =
      response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/i)?.[1] || 'snapshot.' + format
    link.href = URL.createObjectURL(await response.blob())
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    return () => notify('Snapshot download started')
  }
  return (
    <Dialog title="Export snapshot" save={download} submit="Download" download>
      <div>
        <strong className="snapshot-file">{file}</strong>
        <p>Download a read-only copy with the capture time and time zone.</p>
        {type === 'board' && <p>Includes all cards and details, even when filtered.</p>}
        {type !== 'doc' && <small>Linked documents are excluded.</small>}
      </div>
      <label>
        Format
        <select aria-label="Format" data-focus value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="html">HTML · Offline web page</option>
          <option value="pdf">PDF · Print-friendly document</option>
        </select>
      </label>
    </Dialog>
  )
}

export function Obsidian({ file }) {
  const { state } = useProject()
  if (!/\.(md|canvas)$/i.test(file)) return null
  return (
    <a
      className="btn"
      href={'obsidian://open?path=' + encodeURIComponent(state.root + '/' + file)}
      title="Requires the project to be in an Obsidian vault"
    >
      <ExternalLink /> Obsidian
    </a>
  )
}
export function Dialog({
  title,
  children,
  save,
  submit = 'Save',
  footer,
  alternative,
  wide = false,
  download = false,
}) {
  const { setModal, refresh } = useProject(),
    ref = useRef()
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    const dlg = ref.current,
      previous = document.activeElement
    dlg.showModal()
    dlg.querySelector('[data-focus]')?.focus()
    return () => {
      dlg.close()
      previous?.focus()
    }
  }, [])
  async function commit(e) {
    e.preventDefault()
    if (!save || busy) return
    setBusy(true)
    try {
      const after = await save()
      if (!download) await refresh()
      setModal(null)
      if (typeof after === 'function') after()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) setModal(null)
      }}
    >
      <form onSubmit={commit}>
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button
            type="button"
            disabled={busy}
            className="icon"
            aria-label="Close"
            onClick={() => setModal(null)}
          >
            <X />
          </button>
        </header>
        <div className="fields">{children}</div>
        {error && (
          <p role="alert" className="warning">
            {error}
          </p>
        )}
        <footer>
          {footer}
          <span className="grow" />
          <button type="button" disabled={busy} onClick={() => setModal(null)}>
            {save ? 'Cancel' : 'Close'}
          </button>
          {save && (
            <button className="primary" disabled={busy}>
              {busy ? (download ? 'Exporting…' : 'Saving…') : submit}
            </button>
          )}
        </footer>
        {alternative}
      </form>
    </dialog>
  )
}
export function DocumentSelect({ value, setValue, optional = false, except }) {
  const { state } = useProject(),
    [q, setQ] = useState('')
  const docs = state.docs.filter(
    (d) => d.path !== except && (d.title + ' ' + d.path).toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <div className="picker">
      <label>
        Find a document
        <input
          type="search"
          placeholder="Filter by title or path"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <label>
        Document
        <select
          aria-label="Document"
          required={!optional}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        >
          <option value="">{optional ? 'Use this note as the plan' : 'Choose a document'}</option>
          {value && !docs.some((d) => d.path === value) && <option value={value}>{value}</option>}
          {docs.map((d) => (
            <option key={d.path} value={d.path}>
              {d.path}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
