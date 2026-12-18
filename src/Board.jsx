import { AskAgent, Prompt } from './Prompts'
import React, { useState, useRef } from 'react'
import { Plus, Settings2, ArrowUp, ArrowDown, Trash2, SquarePen, Link2, Copy } from 'lucide-react'
import { useProject, go, href, request, Tag, Progress, Dialog, DocumentSelect, Obsidian } from './common'

const newBoard = () => ({
  version: 1,
  name: '',
  columns: ['Backlog', 'In progress', 'Review', 'Done'].map((name) => ({ name, cards: [] })),
})
const persist = (board, data) => request('boards', { key: board?.key, rev: board?.rev, data })
export function BoardEditor({ board, source }) {
  const [data, update] = useState(() => structuredClone(board?.data || newBoard()))
  function change(fn) {
    const draft = structuredClone(data)
    fn(draft.columns)
    update(draft)
  }
  async function save() {
    if (data.columns.some((c) => !c.name.trim()) || !data.name.trim())
      throw Error('Give the board and each column a name.')
    const next = structuredClone(data)
    if (source) next.columns[0].cards.push({ ref: source })
    const { key } = await persist(board, next)
    return () => go('board', key)
  }
  return (
    <Dialog
      title={board ? 'Board settings' : 'New board'}
      save={save}
      submit={board ? 'Save changes' : 'Create board'}
      alternative={
        !board && (
          <Prompt alternative action="createBoard" name={data.name} columns={data.columns} file={source} />
        )
      }
    >
      <label>
        Board name
        <input
          data-focus
          required
          maxLength={240}
          placeholder="e.g. Product roadmap"
          value={data.name}
          onChange={(e) => update({ ...data, name: e.target.value })}
        />
      </label>
      <div>
        <strong>Columns</strong>
        {data.columns.map((col, i) => (
          <div className="row col-input" key={i}>
            <input
              required
              aria-label={'Column ' + (i + 1)}
              value={col.name}
              onChange={(e) => change((cols) => (cols[i].name = e.target.value))}
            />
            {[-1, 1].map((step) => (
              <button
                type="button"
                key={step}
                className="icon"
                aria-label={step === 1 ? 'Move column down' : 'Move column up'}
                disabled={!data.columns[i + step]}
                onClick={() => change((cols) => cols.splice(i + step, 0, ...cols.splice(i, 1)))}
              >
                {step === 1 ? <ArrowDown /> : <ArrowUp />}
              </button>
            ))}
            <button
              type="button"
              aria-label="Remove empty column"
              title="Only empty columns can be removed"
              className="icon"
              disabled={data.columns.length < 2 || !!col.cards.length}
              onClick={() => change((cols) => cols.splice(i, 1))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="plain"
          onClick={() => change((cols) => cols.push({ name: '', cards: [] }))}
        >
          <Plus /> Add column
        </button>
      </div>
      {source && <p>The first column will link to {source}.</p>}
    </Dialog>
  )
}
export function CardEditor({ board, ci = 0, index, source }) {
  const { state } = useProject()
  const [target, setTarget] = useState(board || state.boards[0])
  const card = board?.data.columns[ci].cards[index]
  const [linking, setLinking] = useState(!!(card?.ref || source))
  const [ref, setRef] = useState(source || card?.ref || '')
  const [title, setTitle] = useState(card?.title || ''),
    [body, setBody] = useState(card?.body || '')
  const [column, setColumn] = useState(ci),
    [pos, setPos] = useState(index ?? -1)
  const [checked, setChecked] = useState(!!card?.checked)
  const [remove, askRemove] = useState(false)
  if (!target) return <BoardEditor source={source} />
  const choices = target.data.columns[column].cards.length + (card && column === ci ? 0 : 1)
  async function save() {
    const data = structuredClone(target.data)
    if (card) data.columns[ci].cards.splice(index, 1)
    if (!remove) {
      if (linking && data.columns.some((c) => c.cards.some((k) => k.ref === ref)))
        throw Error('This document is already on the board.')
      const next = linking ? { ...card, ref } : { ...card, title: title.trim(), body }
      const cards = data.columns[column].cards
      next.checked = checked
      cards.splice(pos === -1 ? cards.length : pos, 0, next)
    }
    await persist(target, data)
    return () => go('board', target.key)
  }
  return (
    <Dialog
      title={remove ? 'Remove card?' : card ? 'Edit card' : source ? 'Add to board' : 'New card'}
      save={save}
      submit={remove ? 'Remove card' : card ? 'Save changes' : 'Add card'}
      footer={
        card && (
          <button type="button" className="plain danger" onClick={() => askRemove(!remove)}>
            {remove ? (
              'Keep card'
            ) : (
              <>
                <Trash2 /> Remove
              </>
            )}
          </button>
        )
      }
    >
      {remove ? (
        <p>
          {linking
            ? 'The original document will stay where it is.'
            : 'The card and its text will be removed from this board.'}
        </p>
      ) : (
        <>
          {!card && !source && (
            <div className="switch">
              {['Text card', 'Link document'].map((s, i) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={linking === !!i}
                  onClick={() => setLinking(!!i)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {source ? (
            <p className="filepath">{source}</p>
          ) : linking ? (
            <DocumentSelect value={ref} setValue={setRef} />
          ) : (
            <>
              <label>
                Title
                <input
                  data-focus
                  required
                  maxLength={240}
                  placeholder="What needs doing?"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Details
                <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
              </label>
            </>
          )}
          {!board && (
            <label>
              Board
              <select
                value={target.key}
                onChange={(e) => {
                  setTarget(state.boards.find((b) => b.key === e.target.value))
                  setColumn(0)
                  setPos(-1)
                }}
              >
                {state.boards.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.data.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="donecheck">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />{' '}
            Completed
          </label>
          <div className="row pair">
            <label>
              Column
              <select
                aria-label="Column"
                value={column}
                onChange={(e) => {
                  setColumn(Number(e.target.value))
                  setPos(-1)
                }}
              >
                {target.data.columns.map((c, i) => (
                  <option key={i} value={i}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Position
              <select aria-label="Position" value={pos} onChange={(e) => setPos(Number(e.target.value))}>
                <option value={-1}>Last</option>
                {Array.from({ length: choices }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
    </Dialog>
  )
}
export function Board({ board }) {
  const { state, setModal, report, refresh, notify } = useProject()
  const drag = useRef(null)
  const [marker, mark] = useState('')
  if (!board)
    return <div className="empty">This board is unavailable. Select another or check for file errors.</div>
  function stop() {
    drag.current = null
    mark('')
  }
  async function drop(event, column, index) {
    event.preventDefault()
    event.stopPropagation()
    const origin = drag.current
    stop()
    if (!origin) return
    const data = structuredClone(origin.board.data)
    const [card] = data.columns[origin.column].cards.splice(origin.index, 1)
    const target = data.columns[column]?.cards
    if (!target) return
    if (origin.column === column && origin.index < index) index--
    target.splice(index, 0, card)
    try {
      await persist(origin.board, data)
      await refresh()
    } catch (error) {
      report(error.message)
    }
  }
  function dest(column, index) {
    return {
      onDragOver: (e) => {
        if (drag.current) {
          e.preventDefault()
          e.stopPropagation()
          mark(column + '/' + index)
        }
      },
      onDrop: (e) => drop(e, column, index),
    }
  }
  async function copyReference(card, column, doc) {
    const heading = [board.data.name, column, doc?.title || card.title || 'Missing document'].join(' → ')
    const text = [board.ref + ':' + card.line, heading, card.ref].filter(Boolean).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      notify('Card reference copied')
    } catch {
      setModal(
        <Dialog title="Copy reference">
          <label>
            Copy this text to your agent
            <textarea readOnly data-focus rows={5} value={text} onFocus={(e) => e.target.select()} />
          </label>
        </Dialog>,
      )
    }
  }
  function edit(ci, index) {
    setModal(<CardEditor board={board} ci={ci} index={index} />)
  }
  return (
    <section className="board-page">
      <div className="heading">
        <div>
          <h1>{board.data.name}</h1>
          <div className="filepath">{board.ref}</div>
        </div>
        <div className="row wrap">
          <AskAgent action="board" file={board.ref} />
          <Obsidian file={board.ref} />
          <button onClick={() => setModal(<BoardEditor board={board} />)}>
            <Settings2 /> Board settings
          </button>
        </div>
      </div>
      <div className="lanes">
        {board.data.columns.map(({ name, cards }, ci) => (
          <section key={ci} className={'lane color' + (ci % 5)} {...dest(ci, cards.length)}>
            <header>
              <span className="dot" />
              <h3>{name}</h3>
              <small>{cards.length}</small>
              <span className="grow" />
              <button className="icon" aria-label={'New card in ' + name} onClick={() => edit(ci)}>
                <Plus />
              </button>
            </header>
            {cards.map((card, i) => {
              const doc = state.docs.find((d) => d.path === card.ref)
              return (
                <article
                  className={'card ' + (marker === ci + '/' + i ? 'drop' : '')}
                  key={i}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', card.ref || card.title)
                    drag.current = { board, column: ci, index: i }
                  }}
                  onDragEnd={stop}
                  {...dest(ci, i)}
                >
                  <div className="row">
                    {card.checked && <span className="complete">✓ Done</span>}
                    <Tag kind={doc?.category || (card.ref ? 'Missing' : 'Card')} />
                    <span className="grow" />
                    <button
                      aria-label="Copy reference"
                      className="icon"
                      title="Copy reference"
                      onClick={() => copyReference(card, name, doc)}
                    >
                      <Copy size={15} />
                    </button>
                    <button aria-label="Edit card" className="icon" onClick={() => edit(ci, i)}>
                      <SquarePen size={15} />
                    </button>
                  </div>
                  {doc ? (
                    <a className="title" draggable={false} href={href('doc', card.ref)}>
                      {doc.title}
                    </a>
                  ) : (
                    <button className="title" onClick={() => edit(ci, i)}>
                      {card.title || 'Missing document'}
                    </button>
                  )}
                  {card.body && <p>{card.body}</p>}
                  {card.ref && (
                    <div className="ref" title={card.ref}>
                      <Link2 size={13} />
                      <span>{card.ref}</span>
                    </div>
                  )}
                  <Progress doc={doc} />
                </article>
              )
            })}
            <button
              className={'plain add ' + (marker === ci + '/' + cards.length ? 'drop' : '')}
              onClick={() => edit(ci)}
            >
              <Plus /> Add card
            </button>
          </section>
        ))}
      </div>
    </section>
  )
}
