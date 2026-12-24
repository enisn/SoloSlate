import { AskAgent } from './Prompts'
import React, { useEffect, useRef, useState } from 'react'
import { ReadAloud } from './ReadAloud'
import { InlineEditor, MarkdownBody, MarkdownField, withoutHeader } from './Markdown'
import DOMPurify from 'dompurify'
import {
  FileText,
  ArrowLeft,
  Plus,
  ArrowUpRight,
  SquarePen,
  Inbox as Tray,
  Search,
  Volume2,
} from 'lucide-react'
import {
  useProject,
  useDocumentLink,
  go,
  href,
  request,
  Tag,
  Progress,
  Dialog,
  DocumentSelect,
  CopyReference,
  ReferenceActions,
  ExportSnapshot,
  Obsidian,
  pending,
  kinds,
} from './common'
import { CardEditor } from './Board'

export function NoteEditor({ note, convert = false, onClose }) {
  const Form = onClose ? InlineEditor : Dialog
  const initial = note?.data || { title: '', body: '', status: 'pending' }
  const [title, T] = useState(initial.title),
    [body, B] = useState(initial.body),
    [status, S] = useState(convert ? 'planned' : initial.status),
    [plan, P] = useState(initial.plan || '')
  const { state, notify } = useProject()
  async function save() {
    const data = {
      ...initial,
      title: note ? title.trim() : undefined,
      body,
      status,
      plan: status === 'planned' && plan ? plan : undefined,
    }
    const result = await request('notes', { key: note?.key, rev: note?.rev, data })
    return () => {
      notify('Saved to ' + result.ref)
      if (status === 'planned') go('doc', plan || result.ref)
    }
  }
  return (
    <Form
      onClose={onClose}
      stale={note && state.notes.find((n) => n.key === note.key)?.rev !== note.rev}
      title={note ? 'Edit idea' : 'Quick note'}
      save={save}
      submit={note ? 'Save changes' : 'Save to inbox'}
    >
      {note && (
        <label>
          Title
          <input
            data-focus
            required
            maxLength={240}
            placeholder="What’s on your mind?"
            value={title}
            onChange={(e) => T(e.target.value)}
          />
        </label>
      )}
      {note ? (
        <MarkdownField value={body} onChange={B} rows={8} />
      ) : (
        <textarea
          data-focus
          required
          aria-label="Note"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
              e.preventDefault()
              e.currentTarget.form.requestSubmit()
            }
          }}
          rows={6}
          value={body}
          onChange={(e) => B(e.target.value)}
          placeholder="What’s on your mind?"
        />
      )}
      {note ? (
        <label>
          Status
          <select value={status} onChange={(e) => S(e.target.value)}>
            <option value="pending">Pending</option>
            <option value="clarifying">Clarifying</option>
            <option value="planned">Planned</option>
            <option value="archived">Archived</option>
          </select>
        </label>
      ) : (
        <small>
          Save to {state.inbox}/ with <kbd>{/Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl'} + Enter</kbd>
        </small>
      )}
      {status === 'planned' && (
        <>
          <DocumentSelect optional value={plan} setValue={P} except={note?.ref} />
          <small>
            {plan
              ? 'The original idea will point to this file.'
              : 'This note will appear in Plans at its current path.'}
          </small>
        </>
      )}
    </Form>
  )
}
export function Inbox() {
  const { state, setModal } = useProject(),
    [mode, M] = useState('Pending'),
    [editing, edit] = useState(null)
  const rows = (editing?.notes || state.notes).filter(
    (n) => mode === 'All' || (mode === 'Pending' && pending(n)) || n.data.status === mode.toLowerCase(),
  )
  return (
    <section className="page">
      <div className="heading">
        <div>
          <h1>Inbox</h1>
          <p>Ideas and questions in {state.inbox}/</p>
        </div>
        <AskAgent action="inbox" />
      </div>
      <div className="switch">
        {['Pending', 'Planned', 'Archived', 'All'].map((m) => (
          <button key={m} disabled={!!editing} aria-pressed={m === mode} onClick={() => M(m)}>
            {m}
          </button>
        ))}
      </div>
      {!rows.length ? (
        <div className="empty">
          <Tray size={34} />
          <h2>{mode === 'Pending' ? 'No ideas waiting' : 'No notes here'}</h2>
          <button onClick={() => setModal(<NoteEditor />)}>
            <Plus /> Capture an idea
          </button>
        </div>
      ) : (
        <div className="notes">
          {rows.map((n) => (
            <article className="idea" key={n.key}>
              {editing?.key === n.key ? (
                <NoteEditor note={n} convert={editing.convert} onClose={() => edit(null)} />
              ) : (
                <>
                  <div className="row">
                    <span className={'tag ' + n.data.status}>{n.data.status}</span>
                    <span className="grow" />
                    <ReferenceActions text={n.ref} />
                    <button
                      className="icon"
                      aria-label="Edit idea"
                      data-edit
                      disabled={!!editing}
                      onClick={() => edit({ notes: state.notes, key: n.key })}
                    >
                      <SquarePen />
                    </button>
                  </div>
                  <a className="title" href={href('doc', n.ref)}>
                    {n.data.title}
                  </a>
                  <p>
                    {n.data.body.trimStart().split('\n')[0].trim() === n.data.title
                      ? n.data.body.trimStart().split('\n').slice(1).join('\n')
                      : n.data.body}
                  </p>
                  <div className="row wrap">
                    <button className="plain" onClick={() => setModal(<CardEditor source={n.ref} />)}>
                      <Plus /> Add to board
                    </button>
                    {pending(n) && (
                      <button
                        disabled={!!editing}
                        onClick={() => edit({ notes: state.notes, key: n.key, convert: true })}
                      >
                        Plan idea <ArrowUpRight />
                      </button>
                    )}
                    {n.data.plan && (
                      <a className="btn" href={href('doc', n.data.plan)}>
                        Open plan <ArrowUpRight />
                      </a>
                    )}
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
export function Library({ kind = '', query }) {
  const { state, setModal } = useProject()
  const noteRefs = new Set(state.notes.map((n) => n.ref))
  const all = state.docs.filter((d) => !kind || d.category === kind)
  const rows = all.filter((d) => (d.title + ' ' + d.path).toLowerCase().includes(query.trim().toLowerCase()))
  const [max, setMax] = useState(() => history.state?.returnTo?.max || 100)
  const documentLink = useDocumentLink({ query, max })
  return (
    <section className="page">
      <div className="heading">
        <div>
          <h1>
            {kind || 'Documents'} <small>{rows.length}</small>
          </h1>
          <p>
            {kind === 'Roadmaps'
              ? 'Milestones and progress from your existing Markdown files.'
              : 'Files in ' + state.name + ' · ordered by last edit'}
          </p>
        </div>
      </div>
      {!rows.length ? (
        <div className="empty">
          <Search size={35} />
          <h2>{all.length ? 'No matching documents' : 'No documents yet'}</h2>
          <p>
            {all.length
              ? 'Try a shorter title or path.'
              : 'Add a Markdown file to this project and it will appear here.'}
          </p>
        </div>
      ) : (
        <div className="table">
          <div className="docrow labels">
            <span>Document</span>
            <span>Category</span>
            <span>Updated</span>
            <span />
          </div>
          {rows.slice(0, max).map((d) => {
            const Icon = kinds[d.category] || FileText
            return (
              <div key={d.path} className="docrow">
                <div className="row doc-name">
                  <a {...documentLink(d.path)}>
                    <span className={'fileicon ' + d.category}>
                      <Icon size={18} />
                    </span>
                    <span>
                      <strong>{d.title}</strong>
                      <span className="filepath">{d.path}</span>
                    </span>
                  </a>
                  {noteRefs.has(d.path) && <ReferenceActions text={d.path} />}
                </div>
                <Tag kind={d.category} />
                <span className="modified">
                  {new Date(d.modified).toLocaleDateString('en', { day: 'numeric', month: 'short' })}
                  <Progress doc={d} />
                </span>
                <button
                  className="icon"
                  aria-label={'Add ' + d.title + ' to board'}
                  title="Add to board"
                  onClick={() => setModal(<CardEditor source={d.path} />)}
                >
                  <Plus />
                </button>
              </div>
            )
          })}
          {rows.length > max && (
            <button className="more" onClick={() => setMax(max + 100)}>
              Show more
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function DocumentEditor({ file, draft, stale, onClose }) {
  const [value, setValue] = useState(draft.text.replaceAll('\r\n', '\n'))
  const { notify } = useProject()
  async function save() {
    const data = draft.text.includes('\r\n') ? value.replaceAll('\n', '\r\n') : value
    await request('document', { key: file, rev: draft.rev, data })
    return () => notify('Saved to ' + file)
  }
  return (
    <InlineEditor title="Edit document" save={save} stale={stale} onClose={onClose}>
      <MarkdownField document value={value} onChange={setValue} rows={18} />
    </InlineEditor>
  )
}

export function Reader({ file, doc }) {
  const article = useRef(null)
  const readButton = useRef(null)
  const [reading, setReading] = useState(false)
  const { state, setModal } = useProject(),
    note = state.notes.find((n) => n.ref === file)
  const [source, setSource] = useState(null),
    [error, E] = useState(''),
    [raw, R] = useState(false),
    [draft, edit] = useState(null)
  useEffect(() => {
    let active = true
    setReading(false)
    request('document?path=' + encodeURIComponent(file))
      .then((r) => {
        if (active) {
          setSource({ text: r.text, rev: doc?.rev })
          E('')
        }
      })
      .catch((e) => {
        if (active) E(e.message)
      })
    return () => {
      active = false
    }
  }, [file, doc?.rev])
  function back() {
    if (history.state?.canGoBack) history.back()
    else location.replace(href('docs', doc?.category))
  }
  const backButton = (
    <button onClick={back}>
      <ArrowLeft aria-hidden="true" />
      Back
    </button>
  )
  if (!doc && !draft)
    return (
      <div className="empty">
        {backButton}
        <h2>Document missing or excluded</h2>
        <p>{file}</p>
        <a href="#docs">All documents</a>
      </div>
    )
  const text = source && withoutHeader(source.text)
  const html = /\.html?$/i.test(file)
  const editable = /\.(md|markdown|mdx)$/i.test(file)
  const close = () => edit(null)
  return (
    <section className="reader">
      {!draft && (
        <div className="row wrap tools">
          {backButton}
          <span className="grow" />
          {(note || editable) && (
            <button
              data-edit
              disabled={!note && (!source || source.rev !== doc.rev || !!error)}
              onClick={() => {
                setReading(false)
                edit(note ? { note } : source)
              }}
            >
              <SquarePen />
              {note ? 'Edit idea' : 'Edit document'}
            </button>
          )}
          <button
            onClick={() => {
              setReading(false)
              R(!raw)
            }}
          >
            {raw ? 'Preview' : 'Source'}
          </button>
          {note && <ReferenceActions compact={false} text={note.ref} />}
          <AskAgent action={note ? 'idea' : 'doc'} file={file} />
          <Obsidian file={file} />
          <ExportSnapshot type="doc" itemKey={file} file={file} />
          <button onClick={() => setModal(<CardEditor source={file} />)}>
            <Plus />
            Add to board
          </button>
        </div>
      )}
      <div className="row reader-path">
        <span className="filepath">{file}</span>
        {!note && <CopyReference compact text={file} label="Copy path" message="Path copied" />}
        {!draft && !raw && source && source.rev === doc.rev && !error && (
          <button ref={readButton} aria-expanded={reading} onClick={() => setReading(!reading)}>
            <Volume2 />
            Read aloud
          </button>
        )}
      </div>
      {reading && (
        <ReadAloud
          article={article}
          onClose={() => {
            setReading(false)
            readButton.current?.focus()
          }}
        />
      )}
      {draft ? (
        draft.note ? (
          <NoteEditor note={draft.note} onClose={close} />
        ) : (
          <DocumentEditor file={file} draft={draft} stale={draft.rev !== doc?.rev} onClose={close} />
        )
      ) : (
        <article ref={article} className="markdown">
          {error ? (
            <p role="alert">{error}</p>
          ) : source === null ? (
            'Loading…'
          ) : raw || /\.txt$/i.test(file) ? (
            <pre>{source.text}</pre>
          ) : html ? (
            <div
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(source.text, {
                  USE_PROFILES: { html: true },
                  FORBID_TAGS: [
                    'style',
                    'form',
                    'img',
                    'button',
                    'input',
                    'audio',
                    'video',
                    'source',
                    'iframe',
                    'object',
                    'embed',
                    'base',
                    'link',
                    'meta',
                  ],
                  ALLOWED_ATTR: ['colspan', 'rowspan', 'title'],
                  ALLOW_DATA_ATTR: false,
                }),
              }}
            />
          ) : (
            <>
              {!/^#\s/.test(text) && !(note && text.trimStart().startsWith(doc.title.replace(/…$/, ''))) && (
                <h1>{doc.title}</h1>
              )}
              {note?.data.plan && <a href={href('doc', note.data.plan)}>Open linked plan</a>}
              <MarkdownBody text={text} file={file} />
            </>
          )}
        </article>
      )}
    </section>
  )
}
