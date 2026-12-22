import { AskAgent } from './Prompts'
import React, { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import DOMPurify from 'dompurify'
import { FileText, ArrowLeft, Plus, ArrowUpRight, SquarePen, Inbox as Tray, Search } from 'lucide-react'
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

export function NoteEditor({ note, convert = false }) {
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
    <Dialog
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
      <label>
        {note && 'Details'}
        <textarea
          data-focus={!note ? true : undefined}
          required={!note}
          aria-label={note ? 'Details' : 'Note'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
              e.preventDefault()
              e.currentTarget.form.requestSubmit()
            }
          }}
          rows={6}
          value={body}
          onChange={(e) => B(e.target.value)}
          placeholder={note ? 'Add context, questions or a Markdown checklist…' : 'What’s on your mind?'}
        />
      </label>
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
    </Dialog>
  )
}
export function Inbox() {
  const { state, setModal } = useProject(),
    [mode, M] = useState('Pending')
  const rows = state.notes.filter(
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
          <button key={m} aria-pressed={m === mode} onClick={() => M(m)}>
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
              <div className="row">
                <span className={'tag ' + n.data.status}>{n.data.status}</span>
                <span className="grow" />
                <ReferenceActions text={n.ref} />
                <button
                  className="icon"
                  aria-label="Edit idea"
                  onClick={() => setModal(<NoteEditor note={n} />)}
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
                  <button onClick={() => setModal(<NoteEditor note={n} convert />)}>
                    Plan idea <ArrowUpRight />
                  </button>
                )}
                {n.data.plan && (
                  <a className="btn" href={href('doc', n.data.plan)}>
                    Open plan <ArrowUpRight />
                  </a>
                )}
              </div>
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

// Convert wiki links at the Markdown text-node level, leaving inline and fenced code alone.
function wiki() {
  function walk(node) {
    if (!node.children || node.type === 'link') return
    node.children = node.children.flatMap((child) => {
      if (child.type !== 'text') {
        walk(child)
        return [child]
      }
      const parts = []
      let at = 0
      for (const m of child.value.matchAll(/\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g)) {
        parts.push(
          { type: 'text', value: child.value.slice(at, m.index) },
          {
            type: 'link',
            url: './' + encodeURIComponent(m[1].split('#')[0]),
            title: 'wikilink',
            children: [{ type: 'text', value: m[2] || m[1] }],
          },
        )
        at = m.index + m[0].length
      }
      return parts.concat({ type: 'text', value: child.value.slice(at) })
    })
  }
  return walk
}
function resolve(file, url, docs, localWiki) {
  try {
    const target = decodeURIComponent(url.split('#')[0])
    const sibling = decodeURIComponent(
      new URL(target, 'http://local/' + file.split('/').map(encodeURIComponent).join('/')).pathname,
    ).slice(1)
    const root = target.replace(/^\.?\//, '')
    const candidates = localWiki ? [root, sibling] : [sibling, root]
    for (const s of candidates)
      for (const ext of ['', '.md']) if (docs.some((d) => d.path === s + ext)) return s + ext
    const matches = docs.filter((d) => d.path.endsWith('/' + root + '.md') || d.path.endsWith('/' + root))
    if (matches.length === 1) return matches[0].path
  } catch {}
}
export function Reader({ file, doc }) {
  const { state, setModal } = useProject(),
    note = state.notes.find((n) => n.ref === file)
  const [source, setSource] = useState(null),
    [error, E] = useState(''),
    [raw, R] = useState(false)
  useEffect(() => {
    let active = true
    request('document?path=' + encodeURIComponent(file))
      .then((r) => {
        if (active) {
          setSource(r.text)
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
  if (!doc)
    return (
      <div className="empty">
        {backButton}
        <h2>Document missing or excluded</h2>
        <p>{file}</p>
        <a href="#docs">All documents</a>
      </div>
    )
  const text = source?.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
  const html = /\.html?$/i.test(file)
  const link = ({ href: url = '', children, title }) => {
    if (/^https?:\/\//i.test(url))
      return (
        <a href={url} rel="noopener noreferrer" target="_blank">
          {children}
        </a>
      )
    const ref = resolve(file, url, state.docs, title === 'wikilink')
    return ref ? <a href={href('doc', ref)}>{children}</a> : <span title={url}>{children}</span>
  }
  return (
    <section className="reader">
      <div className="row wrap tools">
        {backButton}
        <span className="grow" />
        {note && (
          <button onClick={() => setModal(<NoteEditor note={note} />)}>
            <SquarePen />
            Edit idea
          </button>
        )}
        <button onClick={() => R(!raw)}>{raw ? 'Preview' : 'Source'}</button>
        {note && <ReferenceActions compact={false} text={note.ref} />}
        <AskAgent action={note ? 'idea' : 'doc'} file={file} />
        <Obsidian file={file} />
        <ExportSnapshot type="doc" itemKey={file} file={file} />
        <button onClick={() => setModal(<CardEditor source={file} />)}>
          <Plus />
          Add to board
        </button>
      </div>
      <div className="row reader-path">
        <span className="filepath">{file}</span>
        {!note && <CopyReference compact text={file} label="Copy path" message="Path copied" />}
      </div>
      <article className="markdown">
        {error ? (
          <p role="alert">{error}</p>
        ) : source === null ? (
          'Loading…'
        ) : raw || /\.txt$/i.test(file) ? (
          <pre>{source}</pre>
        ) : html ? (
          <div
            dangerouslySetInnerHTML={{
              __html: DOMPurify.sanitize(source, {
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
            <Markdown remarkPlugins={[gfm, wiki]} components={{ a: link, img: ({ alt }) => <em>{alt}</em> }}>
              {text}
            </Markdown>
          </>
        )}
      </article>
    </section>
  )
}
