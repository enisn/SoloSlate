import { validLabel } from './labels.js'
import { boardText, parseBoard, validateCanvas } from './formats.js'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import YAML from 'yaml'
import { stateDir, inbox, read, save, slug, locate, digest, relative, check } from './files.js'
import { discover, isDoc, summarize } from './discovery.js'

function ideaTitle(body) {
  check(typeof body === 'string' && body.trim(), 'Enter a note before saving.')
  const first = body
    .trim()
    .split(/\r?\n/, 1)[0]
    .replace(/^(?:#{1,6}|[-*+](?: \[[ xX]\])?|>)\s+/, '')
    .trim()
  const chars = Array.from(first)
  return chars.length > 64 ? chars.slice(0, 63).join('').trimEnd() + '…' : first
}

const boardsDir = stateDir + '/Boards'
const id = () => randomUUID().slice(0, 8)
function noteKey() {
  const now = new Date()
  const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  return date + '-' + id()
}
const validId = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,119}$/.test(value)
const title = (value) => typeof value === 'string' && value.trim() && value.length <= 240
const list = (v) => Array.isArray(v) && v.length > 0
const isRef = (v) => relative(v) && isDoc(v)

export function validateBoard(board) {
  check(
    board?.version === 1 && title(board.name) && list(board.columns),
    'A board needs version 1, a name and columns',
  )
  for (const column of board.columns) {
    check(title(column?.name) && Array.isArray(column.cards), 'Every column needs a name and cards array')
    for (const card of column.cards) {
      check(
        card && (card.ref !== undefined ? isRef(card.ref) : title(card.title)),
        'Card needs a project reference or a title',
      )
      check(card.title === undefined || title(card.title), 'Invalid title')
      check(
        card.labels === undefined || (Array.isArray(card.labels) && card.labels.every(validLabel)),
        'Invalid card labels. Use words, hyphens, underscores or nested labels separated by slashes.',
      )
      check(card.body === undefined || typeof card.body === 'string', 'Invalid card text')
    }
  }
  return board
}
export function parseNote(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  check(match, 'Missing note header')
  const meta = YAML.parse(match[1], { maxAliasCount: 0 })
  return validateNote({ ...meta, body: text.slice(match[0].length).replace(/\r?\n$/, '') })
}
function validateNote(note) {
  check(note?.soloslate === true, 'Only SoloSlate inbox notes can be edited here')
  check(title(note?.title) && typeof note.body === 'string', 'Note needs a title and text')
  check(['pending', 'clarifying', 'planned', 'archived'].includes(note.status), 'Unknown note status')
  check(!note.plan || isRef(note.plan), 'Invalid plan path')

  return note
}
export function writeNote(note) {
  const { body, ...data } = validateNote(note)
  return '---\n' + YAML.stringify(data, { lineWidth: 0 }) + '---\n' + body + '\n'
}
function loadManaged(root, dir, ext, parse, warnings) {
  const folder = path.dirname(locate(root, dir + '/_'))
  if (!fs.existsSync(folder)) return []
  const result = []
  for (const file of fs.readdirSync(folder).sort()) {
    if (!file.endsWith(ext)) continue
    const key = file.slice(0, -ext.length),
      ref = dir + '/' + file
    try {
      check(validId(key), 'Expected a lowercase filename with letters, numbers, hyphens or underscores')
      const text = read(root, ref),
        data = parse(text)
      result.push({ key, ref, rev: digest(text), data })
    } catch (error) {
      warnings.push(ref + ' • ' + error.message)
    }
  }
  return result
}
// Only upgrade byte-identical copies from earlier releases.
const previousSkills = {
  soloslate: [
    '041f794b2e361ae38c3faf54aadf1acee5be1ecbcb941ee32a3ffec5db68c024',
    'c9bada7906591a71614a91fec61c1f3400de123aa65e0073907c46aac4ce544b',
    '1dd93111a4ef597642ce12532f6731eda243867dbcf26d92b7630bfcf06c5ed3',
  ],
  'soloslate-kanban': [
    '74752cbba454fefa777acb0a4367e16bee8f9660de30e584c27eeb6d267892c7',
    '3d674aa4e169c8cd24b958dd356f1be0ead98f22c87b8684ae791113fd1892c0',
  ],
  'soloslate-docs': ['a4fc17998ade2de9ea61c2c1fd6659f890567f9f84b26e6c06f32658f2e4f1e7'],
  'soloslate-canvas': ['7cb315b9725bec094affbe8b232293d7d8a197924b8cb54ace802dabb576929b'],
}
export function skillFiles(root) {
  return Object.entries(previousSkills).map(([name, versions]) => {
    const target = '.agents/skills/' + name + '/SKILL.md'
    const text = fs.readFileSync(new URL('../' + target, import.meta.url), 'utf8')
    const existing = read(root, target)
    const custom = existing !== null && existing !== text && !versions.includes(digest(existing))
    return { target, text, existing, custom }
  })
}

export function project(directory) {
  const root = fs.realpathSync(directory),
    cache = new Map()
  function notePath(key) {
    check(relative(key) && !key.includes('/') && key.length < 240, 'Invalid note identifier')
    return inbox + '/' + key + '.md'
  }
  function snapshot() {
    const { docs, warnings, excluded } = discover(root, cache)
    let boards = [],
      notes = [],
      canvases = []
    try {
      boards = loadManaged(root, boardsDir, '.md', (s) => validateBoard(parseBoard(s)), warnings)
      for (let i = docs.length - 1; i >= 0; i--) {
        const { path: ref, rev } = docs[i]
        if (!ref.endsWith('.canvas')) continue
        docs.splice(i, 1)
        try {
          const data = validateCanvas(JSON.parse(read(root, ref)))
          canvases.unshift({ key: ref, ref, rev, data, name: path.basename(ref, '.canvas') })
        } catch (error) {
          warnings.push(ref + ' • ' + error.message)
        }
      }
      const folder = path.dirname(locate(root, inbox + '/_'))
      if (fs.existsSync(folder))
        for (const file of fs.readdirSync(folder)) {
          if (!file.endsWith('.md')) continue
          const key = file.slice(0, -3),
            ref = inbox + '/' + file
          try {
            const text = read(root, notePath(key))
            if (!/^---\r?\n/.test(text) || !/^soloslate:\s*true\s*$/m.test(text.split(/\r?\n---/)[0]))
              continue
            const data = parseNote(text),
              rev = digest(text)
            notes.push({ key, ref, rev, data, modified: fs.statSync(path.join(root, ref)).mtimeMs })
            const entry = {
              ...summarize(ref, text),
              title: data.title,
              category: data.status === 'planned' && !data.plan ? 'Plans' : 'Notes',
              modified: fs.statSync(path.join(root, ref)).mtimeMs,
            }
            const i = docs.findIndex((d) => d.path === ref)
            if (i === -1) docs.push(entry)
            else docs[i] = entry
          } catch (e) {
            warnings.push(ref + ' • ' + e.message)
          }
        }
      notes.sort((a, b) => b.modified - a.modified)
      docs.sort((a, b) => b.modified - a.modified)
    } catch (error) {
      warnings.push(error.message)
    }
    return { name: path.basename(root), root, inbox, canvases, docs, boards, notes, warnings, excluded }
  }
  function board(data, key, revision = null) {
    validateBoard(data)
    if (!key) key = slug(data.name) + '-' + id()
    check(validId(key), 'Invalid board identifier')
    const rev = save(root, boardsDir + '/' + key + '.md', boardText(data), revision)
    return { key, rev }
  }
  function updateDocument(text, key, revision) {
    check(typeof text === 'string' && !text.includes('\0'), 'Expected Markdown text')
    check(relative(key) && /\.(md|markdown|mdx)$/i.test(key), 'Expected a Markdown document')
    const { docs, notes } = snapshot()
    const doc = docs.find((d) => d.path === key)
    check(doc, 'Document missing or excluded', 404)
    check(!notes.some((n) => n.ref === key), 'Edit this document as an inbox note')
    check(doc.rev === revision, 'File changed on disk. Reload before saving. Your edits are still here.', 409)
    return { rev: save(root, key, text, revision, { preserveMode: true }) }
  }
  function init() {
    const file = boardsDir + '/project.md'
    if (read(root, file) !== null) return { key: 'project', existing: true }
    const { docs } = snapshot()
    const refs = (...types) =>
      types
        .flatMap((type) => docs.filter((d) => d.category === type).slice(0, Math.ceil(6 / types.length)))
        .map((d) => ({ ref: d.path }))
    return board(
      {
        version: 1,
        name: 'Project board',
        columns: [
          { name: 'Roadmaps', cards: refs('Roadmaps', 'Overview') },
          { name: 'Plans', cards: refs('Plans', 'Specs', 'Tasks') },
          { name: 'In progress', cards: [] },
          { name: 'Done', cards: [] },
        ],
      },
      'project',
    )
  }
  function note(data, key, revision = null) {
    const fields = { ...data, soloslate: true }
    if (revision === null) {
      check(!key, 'Missing note revision', 409)
      if (!fields.title) {
        fields.title = ideaTitle(fields.body)
        fields.titleSource = 'auto'
      } else if (fields.titleSource === 'auto') delete fields.titleSource
      do {
        key = noteKey()
      } while (read(root, notePath(key)) !== null)
    } else {
      const previous = parseNote(read(root, notePath(key)) ?? '')
      if (
        fields.titleSource === 'auto' &&
        (previous.titleSource !== 'auto' || fields.title !== previous.title)
      ) {
        delete fields.titleSource
      }
    }
    const file = notePath(key)
    return { key, ref: file, rev: save(root, file, writeNote(fields), revision) }
  }
  function canvas(data, key, revision = null) {
    if (!key) {
      check(title(data?.name) && !/[\\/:*?"<>|\r\n]/.test(data.name), 'Choose a valid file name')
      key = stateDir + '/Canvases/' + data.name.trim() + '.canvas'
      data = { nodes: [], edges: [] }
      revision = null
    } else {
      check(revision && snapshot().canvases.some((c) => c.key === key), 'Canvas missing or excluded', 409)
    }
    const text = JSON.stringify(validateCanvas(data), null, 2) + '\n'
    return { key, rev: save(root, key, text, revision) }
  }
  function installSkill() {
    const targets = [],
      kept = []
    for (const { target, text, existing, custom } of skillFiles(root)) {
      if (custom) kept.push(target)
      else {
        if (existing !== text) save(root, target, text, existing === null ? null : digest(existing))
        targets.push(target)
      }
    }
    return { targets, kept }
  }
  return { root, snapshot, board, updateDocument, init, note, canvas, installSkill }
}
