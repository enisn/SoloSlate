import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  Ellipsis,
  ChevronDown,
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
export function remember(values) {
  history.replaceState({ ...history.state, ...values }, '')
}
export function clearReturnTarget() {
  if (history.state?.returnTo) remember({ returnTo: null })
}
export function useDocumentLink(context) {
  const previous = useRef(null)
  useLayoutEffect(() => {
    previous.current?.focus()
  }, [])
  return (file) => ({
    href: href('doc', file),
    ref: history.state?.returnTo?.file === file ? previous : null,
    onClick: (event) => {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)
        remember({ returnTo: { ...context, file } })
    },
  })
}
export const pending = (n) => ['pending', 'clarifying'].includes(n.data.status)
async function fetchApi(path, body, signal) {
  const response = await fetch(
    '/api/' + path,
    body
      ? {
          method: 'POST',
          signal,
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
export function CopyReference({
  text,
  compact = false,
  message = 'Note reference copied',
  label = 'Copy reference',
}) {
  const { notify, setModal } = useProject()
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      notify(message)
    } catch {
      setModal(
        <Dialog title={label}>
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
      aria-label={label}
      className={compact ? 'icon' : undefined}
      title={compact ? label : undefined}
      onClick={copy}
    >
      <Copy size={compact ? 15 : 16} />
      {!compact && label}
    </button>
  )
}

export function ReferenceActions({ text, message, compact = true }) {
  const controls = (
    <>
      <CopyReference compact={compact} text={text} message={message} />
      <OpenInApp text={text} compact={compact}>
        {compact && <CopyReference text={text} message={message} />}
      </OpenInApp>
    </>
  )
  return compact ? controls : <div className="copy-actions">{controls}</div>
}

export function OpenInApp({ text, compact = false, children }) {
  const { state } = useProject()
  const id = React.useId()
  const prompt = encodeURIComponent(text)
  const links = [
    ['Codex', `codex://new?prompt=${prompt}&path=${encodeURIComponent(state.root)}`],
    ['Claude', `claude://claude.ai/new?q=${prompt}`],
    ['Antigravity', `antigravity://open?prompt=${prompt}`],
  ]
  return (
    <>
      <button
        type="button"
        className={compact ? 'icon' : 'app-toggle'}
        aria-label="Open in app"
        title="Open in app"
        popoverTarget={id}
      >
        {compact ? <Ellipsis size={15} /> : <ChevronDown size={16} />}
      </button>
      <div
        id={id}
        popover="auto"
        className="reference-actions"
        onClick={(event) => {
          if (event.target.closest('a, button')) event.currentTarget.hidePopover()
        }}
      >
        {links.map(([name, url]) => (
          <a key={name} href={url} draggable={false} className="btn">
            <ExternalLink size={16} /> Open in {name}
          </a>
        ))}
        {children}
      </div>
    </>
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

function SnapshotDialog({ type, itemKey, file, activeLabel }) {
  const { notify } = useProject()
  const [settings, setSettings] = useState({
    type,
    format: 'html',
    options: { label: '', details: true, documents: [] },
  })
  const { format, options } = settings
  const { documents, details, label } = options
  const [result, setResult] = useState(null)
  const current = result?.settings === settings ? result : null
  const preview = current?.preview
  const links = result?.settings.options.label === label ? result.preview?.links : null
  function update(changes) {
    setSettings({ ...settings, options: { ...options, ...changes } })
  }
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetchApi('export-preview', { key: itemKey, data: settings }, controller.signal)
        const preview = await response.json()
        if (!controller.signal.aborted) setResult({ settings, preview })
      } catch (error) {
        if (!controller.signal.aborted) setResult({ settings, error: error.message })
      }
    }
    load()
    return () => controller.abort()
  }, [itemKey, settings])

  async function download() {
    const response = await fetchApi('export', {
      key: itemKey,
      data: { ...settings, revision: preview.revision },
    })
    const link = document.createElement('a')
    link.download =
      response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/i)?.[1] || 'snapshot.' + format
    link.href = URL.createObjectURL(await response.blob())
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    return () => notify('Snapshot download started')
  }
  const unit = type === 'board' ? 'card' : 'node'
  return (
    <Dialog title="Export snapshot" save={download} submit="Download" download wide disabled={!preview}>
      <div className="snapshot-layout">
        <div className="picker">
          <div>
            <strong className="snapshot-file">{file}</strong>
            <p>Read-only copy with capture time and time zone.</p>
          </div>
          <label>
            Format
            <select
              aria-label="Format"
              data-focus
              value={format}
              onChange={(e) => setSettings({ ...settings, format: e.target.value })}
            >
              <option value="html">HTML · Offline web page</option>
              <option value="pdf">PDF · Print-friendly document</option>
              <option value="png">PNG · Image</option>
            </select>
          </label>
          {activeLabel && (
            <label className="snapshot-choice">
              <input
                type="checkbox"
                checked={!!label}
                onChange={(e) => update({ label: e.target.checked ? activeLabel : '', documents: [] })}
              />
              Only cards with #{activeLabel}
            </label>
          )}
          {type === 'board' && (
            <label className="snapshot-choice">
              <input
                type="checkbox"
                checked={details}
                onChange={(e) => update({ details: e.target.checked })}
              />
              Include card details
            </label>
          )}
          {!!links?.length && (
            <div>
              <strong>Linked documents</strong>
              <p>Selected files will be shared in full.</p>
              <div className="snapshot-links">
                {links.map(({ path, available }) => (
                  <label key={path} className="snapshot-choice">
                    <input
                      type="checkbox"
                      disabled={!available}
                      checked={documents.includes(path)}
                      onChange={(e) =>
                        update({
                          documents: e.target.checked
                            ? [...documents, path]
                            : documents.filter((d) => d !== path),
                        })
                      }
                    />
                    {path}
                    {!available && ' (unavailable)'}
                  </label>
                ))}
              </div>
            </div>
          )}
          {type !== 'doc' && (
            <small role="status">
              {preview && preview.count + ' ' + unit + (preview.count === 1 ? '' : 's') + ' · '}
              {documents.length} linked documents included
            </small>
          )}
        </div>
        <div className="snapshot-preview">
          <div className="row wrap">
            <strong className="grow">Content preview</strong>
            <button type="button" onClick={() => update({})}>
              Refresh preview
            </button>
          </div>
          {current?.error ? (
            <div>
              <p className="warning" role="alert">
                {current.error}
              </p>
              {!!documents.length && (
                <button type="button" onClick={() => update({ documents: [] })}>
                  Clear document selection
                </button>
              )}
            </div>
          ) : preview ? (
            <iframe title="Snapshot preview" sandbox="" srcDoc={preview.html} />
          ) : (
            <p role="status">Preparing preview…</p>
          )}
        </div>
      </div>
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
  disabled = false,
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
    if (!save || busy || disabled) return
    setError('')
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
        {download ? (
          <fieldset
            className="fields"
            disabled={busy}
            onChange={() => setError('')}
            onClick={() => setError('')}
          >
            {children}
          </fieldset>
        ) : (
          <div className="fields">{children}</div>
        )}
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
            <button className="primary" disabled={busy || disabled}>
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
