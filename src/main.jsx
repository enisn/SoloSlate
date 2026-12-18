import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  PanelLeft,
  Folder,
  Files,
  Map,
  Inbox as Tray,
  Columns3,
  Waypoints,
  Plus,
  Search,
  Bot,
  ChevronRight,
  X,
  FileText,
  History,
  ArrowUpRight,
  WandSparkles,
  Check,
  Copy,
} from 'lucide-react'
import { Context, Dialog, useProject, go, href, request, pending, kinds } from './common'
import { Board, BoardEditor } from './Board'
import { Reader, Library, Inbox, NoteEditor } from './Library'
import { Canvas, NewCanvas } from './Canvas'
import logo from './slate.svg'
import '@fontsource-variable/inter/index.css'
import './style.css'

function AgentHelp() {
  const { state, refresh } = useProject()
  const [copied, C] = useState(false)
  const [err, setError] = useState('')
  const prompt =
    'Use $soloslate to curate a board from my existing roadmap and plans, then review pending ideas in ' +
    state.name +
    '. Ask me about unclear items before planning. Link existing docs instead of duplicating them.'
  return (
    <Dialog title="Agent handoff">
      <p>
        Give your coding agent the workflow for this project. Install the skill once in{' '}
        <code>.agents/skills/soloslate/</code>.
      </p>
      <button
        type="button"
        onClick={async () => {
          try {
            await request('skill', {})
            await refresh()
            setError('Skill ready for this project.')
          } catch (e) {
            setError(e.message)
          }
        }}
      >
        Install project skill
      </button>
      {err && <p role="status">{err}</p>}
      <p>In a new agent session, ask for the work you want. SoloSlate never runs the agent.</p>
      <div className="quote">{prompt}</div>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(prompt)
          C(true)
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? 'Copied' : 'Copy prompt'}
      </button>
    </Dialog>
  )
}
function Sidebar({ view, param, hide }) {
  const { state, setModal, refresh, report } = useProject()
  const cats = Object.entries(
    state.docs.reduce((s, d) => {
      s[d.category] = (s[d.category] || 0) + 1
      return s
    }, {}),
  ).sort(([a], [b]) => a.localeCompare(b))
  function item(Icon, title, page, key = '', count = null) {
    return (
      <a
        key={page + key}
        className={'nav ' + (view === page && param === key ? 'selected' : '')}
        href={href(page, key)}
        onClick={hide}
      >
        <Icon size={17} />
        <span>{title}</span>
        {count !== null && <small>{count}</small>}
      </a>
    )
  }
  async function seed() {
    try {
      const { key } = await request('init', {})
      await refresh()
      go('board', key)
      hide()
    } catch (e) {
      report(e.message)
    }
  }
  return (
    <>
      <div className="brand">
        <img src={logo} alt="" />
        SoloSlate
        <button className="icon narrow" onClick={hide} aria-label="Close navigation">
          <X />
        </button>
      </div>
      <nav>
        {item(Files, 'Documents', 'docs', '', state.docs.length)}
        {item(Map, 'Roadmaps', 'docs', 'Roadmaps')}
        {item(Tray, 'Inbox', 'inbox', '', state.notes.filter(pending).length)}
        <div className="sectionlabel">
          Boards
          <button
            className="icon"
            aria-label="New board"
            title="New board"
            onClick={() => setModal(<BoardEditor />)}
          >
            <Plus />
          </button>
        </div>
        {state.boards.map((b) => item(Columns3, b.data.name, 'board', b.key))}
        {!state.boards.length && (
          <button className="nav seed" onClick={seed}>
            <WandSparkles size={16} /> Build from docs
          </button>
        )}
        <div className="sectionlabel">
          Canvases
          <button
            className="icon"
            aria-label="New canvas"
            title="New canvas"
            onClick={() => setModal(<NewCanvas />)}
          >
            <Plus />
          </button>
        </div>
        {state.canvases.map((c) => item(Waypoints, c.name, 'canvas', c.key))}
        {!state.canvases.length && (
          <button className="nav" onClick={() => setModal(<NewCanvas />)}>
            <Waypoints />
            Create canvas
          </button>
        )}
        {cats.length > 0 && <div className="sectionlabel">Collections</div>}
        {cats
          .filter(([k]) => !['Roadmaps', 'Documents'].includes(k))
          .map(([k, count]) =>
            item(kinds[k] || (k === 'History' ? History : FileText), k, 'docs', k, count),
          )}
        {cats.some(([k]) => k === 'Documents') &&
          item(FileText, 'Other files', 'docs', 'Documents', cats.find(([k]) => k === 'Documents')[1])}
      </nav>
      <button className="agent" onClick={() => setModal(<AgentHelp />)}>
        <Bot size={18} />
        Agent handoff
        <ArrowUpRight size={15} />
      </button>
    </>
  )
}
function route() {
  const [view, key = ''] = location.hash.slice(1).split('/')
  try {
    return [view, decodeURIComponent(key)]
  } catch {
    return ['docs', '']
  }
}
function App() {
  const [state, setState] = useState(null),
    [online, O] = useState(false),
    [modal, setModal] = useState(null),
    [locationState, L] = useState(route),
    [query, Q] = useState(''),
    [error, report] = useState(''),
    [toast, T] = useState(''),
    [menu, M] = useState(false),
    [collapsed, C] = useState(false)
  const sequence = useRef(0),
    search = useRef(null),
    timer = useRef()
  async function refresh() {
    const n = ++sequence.current
    const next = await request('state')
    if (n === sequence.current) setState(next)
    return next
  }
  function notify(s) {
    T(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => T(''), 3400)
  }
  useEffect(() => {
    const events = new EventSource('/api/events')
    events.onmessage = () => {
      O(true)
      refresh().catch((e) => report(e.message))
    }
    events.onerror = () => O(false)
    const change = () => {
      L(route())
      M(false)
      if (document.activeElement !== search.current) Q('')
    }
    function keys(e) {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') M(false)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        search.current.focus()
        return
      }
      if (e.target.closest('input,textarea,select')) return
      if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) setModal(<NoteEditor />)
      if (e.key === '/') {
        e.preventDefault()
        search.current.focus()
      }
    }
    addEventListener('hashchange', change)
    addEventListener('keydown', keys)
    return () => {
      events.close()
      removeEventListener('hashchange', change)
      removeEventListener('keydown', keys)
    }
  }, [])
  if (!state)
    return (
      <div className="empty">
        {error || 'Connecting to the local workspace…'}
        <button onClick={() => location.reload()}>Retry</button>
      </div>
    )
  const [view, param] = locationState[0]
    ? locationState
    : state.boards.length
      ? ['board', state.boards[0].key]
      : ['docs', '']
  const board = state.boards.find((b) => b.key === param),
    canvas = state.canvases.find((c) => c.key === param)
  const label =
    { doc: 'Documents', board: 'Boards', canvas: 'Canvases', inbox: 'Inbox' }[view] || param || 'Documents'
  return (
    <Context.Provider value={{ state, setModal, refresh, report, notify }}>
      <div className={'shell ' + (menu ? 'opened ' : '') + (collapsed ? 'collapsed' : '')}>
        {menu && <button className="scrim" aria-label="Close menu" onClick={() => M(false)} />}
        <aside>
          <Sidebar view={view} param={param} hide={() => M(false)} />
        </aside>
        <main>
          <div className="topbar">
            <button
              aria-label="Toggle navigation"
              className="icon"
              onClick={() => (matchMedia('(max-width: 800px)').matches ? M(!menu) : C(!collapsed))}
            >
              <PanelLeft size={18} />
            </button>
            <div className="crumb">
              <Folder size={16} />
              <strong>{state.name}</strong>
              <ChevronRight size={15} />
              {label}
            </div>
            <span className="grow" />
            <label className="search">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search documents"
                placeholder="Search documents"
                ref={search}
                value={query}
                onChange={(e) => {
                  Q(e.target.value)
                  if (view !== 'docs' || param) go('docs')
                }}
              />
              <kbd>Ctrl K</kbd>
            </label>
            <span className={'live ' + (online ? '' : 'offline')} role="status">
              <i />
              {online ? 'Live' : 'Reconnecting'}
            </span>
            <button
              className="primary quick"
              aria-label="Quick note"
              onClick={() => setModal(<NoteEditor />)}
            >
              <Plus size={17} />
              <span>Quick note</span>
            </button>
          </div>
          {state.warnings.length > 0 && (
            <details className="warning">
              <summary>{state.warnings.length} file warnings</summary>
              {state.warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </details>
          )}
          {error && (
            <div className="row warning" role="alert">
              {error}
              <button className="icon" aria-label="Dismiss" onClick={() => report('')}>
                <X />
              </button>
            </div>
          )}
          <div className="surface" key={view + param}>
            {view === 'doc' ? (
              <Reader file={param} />
            ) : view === 'board' ? (
              <Board board={board} />
            ) : view === 'canvas' ? (
              <Canvas canvas={canvas} />
            ) : view === 'inbox' ? (
              <Inbox />
            ) : (
              <Library kind={param} query={query} />
            )}
          </div>
        </main>
      </div>
      {modal}
      {toast && (
        <div role="status" className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
