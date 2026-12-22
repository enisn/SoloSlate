import { distinctLabels, labelKey, validLabel } from '../server/labels.js'
import { AskAgent, Prompt } from './Prompts'
import { InlineEditor, MarkdownBody, MarkdownField } from './Markdown'
import React, { useState, useRef } from 'react'
import { Plus, Settings2, ArrowUp, ArrowDown, Trash2, SquarePen, Link2, X } from 'lucide-react'
import {
  useProject,
  go,
  clearReturnTarget,
  useDocumentLink,
  request,
  Tag,
  Progress,
  Dialog,
  DocumentSelect,
  ExportSnapshot,
  Obsidian,
  ReferenceActions,
} from './common'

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
function boardLabels(board) {
  return distinctLabels(
    board.data.columns.flatMap((col) => col.cards.flatMap((card) => card.labels || [])),
  ).sort((a, b) => a.localeCompare(b))
}

function labelNames(value) {
  return distinctLabels(
    value
      .split(/[\s,]+/)
      .filter(Boolean)
      .map((token) => token.replace(/^#/, '')),
  )
}
function labelText(names) {
  return names.map((name) => '#' + name).join(' ')
}

function LabelField({ board, value, onChange }) {
  const chosen = labelNames(value)
  const choices = boardLabels(board)
  const active = new Set(chosen.map(labelKey))
  const last = value.split(/[\s,]/).at(-1).replace(/^#/, '')
  const query = choices.some((name) => labelKey(name) === labelKey(last)) ? '' : labelKey(last)
  const matches = choices.filter((name) => !active.has(labelKey(name)) && labelKey(name).includes(query))
  function add(name) {
    const tokens = value.split(/[\s,]+/).filter(Boolean)
    if (query || tokens.at(-1) === '#') tokens.pop()
    onChange([...tokens, '#' + name].join(' ') + ' ')
  }
  return (
    <div>
      <label>
        Labels
        <input
          aria-describedby="label-help"
          placeholder="#priority/high #size/m #bug"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <small id="label-help">Separate labels with spaces or commas. The # is optional.</small>
      <div className="label-list">
        {chosen.filter(validLabel).map((name) => (
          <button
            key={name}
            type="button"
            className="plain tag card-label"
            aria-label={'Remove label #' + name}
            onClick={() => onChange(labelText(chosen.filter((other) => other !== name)) + ' ')}
          >
            #{name} <X size={13} />
          </button>
        ))}
        {matches.slice(0, 6).map((name) => (
          <button
            key={name}
            type="button"
            className="plain tag suggestion"
            aria-label={'Add label #' + name}
            onClick={() => add(name)}
          >
            <Plus size={13} /> #{name}
          </button>
        ))}
      </div>
    </div>
  )
}

export function CardEditor({ board, ci = 0, index, source, initialLabel, onClose }) {
  const Form = onClose ? InlineEditor : Dialog
  const { state } = useProject()
  const [target, setTarget] = useState(board || state.boards[0])
  const card = board?.data.columns[ci].cards[index]
  const [linking, setLinking] = useState(!!(card?.ref || source))
  const [ref, setRef] = useState(source || card?.ref || '')
  const [title, setTitle] = useState(card?.title || ''),
    [body, setBody] = useState(card?.body || '')
  const [column, setColumn] = useState(ci),
    [pos, setPos] = useState(index ?? -1)
  const [labels, setLabels] = useState(labelText(card?.labels || (initialLabel ? [initialLabel] : [])))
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
      const next = linking ? { ...card, ref, body } : { ...card, title: title.trim(), body }
      const cards = data.columns[column].cards
      const names = labelNames(labels)
      if (!names.every(validLabel))
        throw Error(
          'Use letters, numbers, hyphens, underscores and / between groups. A label cannot be only digits.',
        )
      if (names.length) next.labels = names
      else delete next.labels
      next.checked = checked
      cards.splice(pos === -1 ? cards.length : pos, 0, next)
    }
    await persist(target, data)
    if (!onClose) return () => go('board', target.key)
  }
  return (
    <Form
      onClose={onClose}
      stale={card && state.boards.find((b) => b.key === board.key)?.rev !== board.rev}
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
                <button key={s} type="button" aria-pressed={linking === !!i} onClick={() => setLinking(!!i)}>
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
          )}
          {!source && <MarkdownField value={body} onChange={setBody} />}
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
          <LabelField board={target} value={labels} onChange={setLabels} />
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
    </Form>
  )
}
export function Board({ board: current }) {
  const { state, setModal, report, refresh } = useProject()
  const drag = useRef(null)
  const [editing, setEditing] = useState(null)
  // Keep card positions stable while the file watcher refreshes the project.
  const board = editing?.board || current
  const [marker, mark] = useState('')
  const [filter, setFilter] = useState(() => history.state?.returnTo?.filter || '')
  const documentLink = useDocumentLink({ filter })
  function changeFilter(value) {
    clearReturnTarget()
    setFilter(value)
  }
  if (!board)
    return <div className="empty">This board is unavailable. Select another or check for file errors.</div>
  const labels = boardLabels(board)
  const selected = labels.find((name) => labelKey(name) === filter)
  const matches = (card) => !selected || card.labels?.some((name) => labelKey(name) === filter)
  function stop() {
    drag.current = null
    mark('')
  }
  async function drop(event, column, index) {
    if (!drag.current) return
    event.preventDefault()
    event.stopPropagation()
    const origin = drag.current
    stop()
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
  function cardReference(card, column, doc) {
    const heading = [board.data.name, column, doc?.title || card.title || 'Missing document'].join(' → ')
    return [board.ref + ':' + card.line, heading, card.ref].filter(Boolean).join('\n')
  }
  function edit(ci, index) {
    if (index === undefined) setModal(<CardEditor board={board} ci={ci} initialLabel={selected} />)
    else setEditing({ board, ci, index })
  }
  return (
    <section className="board-page">
      <div className="heading">
        <div>
          <h1>{board.data.name}</h1>
          <div className="filepath">{board.ref}</div>
        </div>
        <div className="row wrap">
          {labels.length > 0 && (
            <select
              aria-label="Filter by label"
              disabled={!!editing}
              className="label-filter"
              value={selected ? filter : ''}
              onChange={(e) => changeFilter(e.target.value)}
            >
              <option value="">All labels</option>
              {labels.map((name) => (
                <option key={name} value={labelKey(name)}>
                  #{name}
                </option>
              ))}
            </select>
          )}
          <AskAgent action="board" file={board.ref} />
          <Obsidian file={board.ref} />
          <ExportSnapshot type="board" itemKey={board.key} file={board.ref} activeLabel={selected} />
          <button disabled={!!editing} onClick={() => setModal(<BoardEditor board={board} />)}>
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
              <small>{selected ? cards.filter(matches).length + '/' + cards.length : cards.length}</small>
              <span className="grow" />
              <button
                disabled={!!editing}
                className="icon"
                aria-label={'New card in ' + name}
                onClick={() => edit(ci)}
              >
                <Plus />
              </button>
            </header>
            {cards.map((card, i) => {
              if (!matches(card)) return null
              if (editing?.ci === ci && editing.index === i)
                return (
                  <article key={i} className="card editing">
                    <CardEditor {...editing} onClose={() => setEditing(null)} />
                  </article>
                )
              const doc = state.docs.find((d) => d.path === card.ref)
              return (
                <article
                  className={'card ' + (marker === ci + '/' + i ? 'drop' : '')}
                  key={i}
                  draggable={!editing}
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
                    <ReferenceActions text={cardReference(card, name, doc)} message="Card reference copied" />
                    <button
                      data-edit
                      disabled={!!editing}
                      aria-label="Edit card"
                      className="icon"
                      onClick={() => edit(ci, i)}
                    >
                      <SquarePen size={15} />
                    </button>
                  </div>
                  {doc ? (
                    <a className="title" draggable={false} {...documentLink(card.ref)}>
                      {doc.title}
                    </a>
                  ) : (
                    <button disabled={!!editing} className="title" onClick={() => edit(ci, i)}>
                      {card.title || 'Missing document'}
                    </button>
                  )}
                  {card.body && (
                    <div className="markdown card-body">
                      <MarkdownBody file={board.ref} text={card.body} />
                    </div>
                  )}
                  {!!card.labels?.length && (
                    <div className="label-list">
                      {card.labels.map((name) => (
                        <button
                          type="button"
                          key={name}
                          className="plain tag card-label"
                          aria-label={'Filter by #' + name}
                          disabled={!!editing}
                          aria-pressed={filter === labelKey(name)}
                          onClick={() => changeFilter(filter === labelKey(name) ? '' : labelKey(name))}
                        >
                          #{name}
                        </button>
                      ))}
                    </div>
                  )}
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
              disabled={!!editing}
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
