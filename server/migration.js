import fs from 'node:fs'
import path from 'node:path'
import { discover } from './discovery.js'
import { stateDir, inbox, locate, check, read, limit, relative } from './files.js'
import { parseNote, writeNote, skillFiles } from './project.js'
import { updateLinks } from './migration-links.js'

const journal = stateDir + '/.migration'
const legacyInboxes = ['Inbox', 'inbox', 'Docs/Inbox', 'docs/inbox']
const stat = (file) => fs.lstatSync(file, { throwIfNoEntry: false })
const isText = (file) => /\.(md|mdx|markdown|canvas|txt)$/i.test(file)

function entries(root, dir) {
  const folder = path.join(root, dir)
  // Inbox may be a symlink into another project. Never inspect its contents.
  let parent = root
  for (const part of dir.split('/')) {
    parent = path.join(parent, part)
    if (!stat(parent)?.isDirectory()) return []
  }
  return fs.readdirSync(folder, { withFileTypes: true })
}

function legacyFiles(root, include) {
  const moves = new Map(),
    folders = new Set()
  function visit(dir) {
    folders.add(dir)
    for (const item of entries(root, dir)) {
      const file = dir + '/' + item.name
      check(
        item.name !== '.git' && (item.isFile() || item.isDirectory()),
        'Refusing nested repository, link or special file: ' + file,
      )
      if (item.isDirectory()) visit(file)
      else moves.set(file, stateDir + file.slice('SoloSlate'.length))
    }
  }
  // A sibling checkout named SoloSlate is not a workspace.
  const old = entries(root, 'SoloSlate')
  if (
    !old.some((item) => item.name === '.git') &&
    old.some((item) => ['Boards', 'Canvases', 'Plans', 'Roadmap.md'].includes(item.name))
  )
    visit('SoloSlate')

  const seen = new Set()
  for (const dir of legacyInboxes) {
    const files = entries(root, dir)
    if (!files.length) continue
    const real = fs.realpathSync(path.join(root, dir))
    if (seen.has(real)) continue
    seen.add(real)
    for (const item of files) {
      if (!item.isFile() || !item.name.endsWith('.md')) continue
      const file = dir + '/' + item.name
      if (!include.includes(file) && stat(locate(root, file))?.size > limit) continue
      const text = read(root, file)
      const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1]
      if (!include.includes(file) && !/^soloslate:[ \t]*true[ \t]*$/m.test(header || '')) continue
      moves.set(file, inbox + '/' + item.name)
      folders.add(dir)
    }
  }
  for (const file of include) {
    check(
      relative(file) && file.endsWith('.md') && legacyInboxes.includes(path.posix.dirname(file)),
      'Expected a legacy inbox note: ' + file,
    )
    if (moves.has(file)) continue
    const migrated = read(root, inbox + '/' + path.posix.basename(file))
    check(migrated && !stat(path.join(root, file)), 'Expected an existing legacy inbox note: ' + file)
    parseNote(migrated)
  }
  return { moves, folders }
}

function revision(file) {
  const s = fs.lstatSync(file, { bigint: true })
  check(s.isFile(), 'Expected a regular file: ' + file)
  return [s.dev, s.ino, s.size, s.mtimeNs].join(':')
}

// Preflight is read-only. Only discover the rest of a project when there are
// actual legacy files, so normal launches do not scan the repository twice.
export function planMigration(root, include = []) {
  check(
    !stat(locate(root, journal)),
    'Interrupted migration. Inspect ' + journal + '/manifest.json and recover the originals before retrying.',
  )
  const { moves, folders } = legacyFiles(root, include)
  if (!moves.size) return null
  const destinations = new Set()
  for (const to of moves.values()) {
    check(
      !destinations.has(to) && !stat(locate(root, to)),
      'Migration would overwrite ' + to + '. Resolve the collision and retry.',
    )
    destinations.add(to)
  }
  const changes = []
  function prepare(from, to, transform) {
    const file = locate(root, from),
      version = revision(file),
      info = stat(file)
    let content
    if (transform) {
      const original = read(root, from)
      const next = transform(original)
      if (next !== original) {
        check(
          !original.includes('\0') && Buffer.byteLength(original) === info.size,
          'Expected UTF-8 text: ' + from,
        )
        check(Buffer.byteLength(next) <= limit, 'Migrated file exceeds 2 MiB: ' + to)
        content = next
      }
    }
    if (from !== to || content !== undefined)
      changes.push({ from, to, version, content, mode: info.mode, modified: info.mtime })
  }
  for (const [from, to] of moves) {
    prepare(
      from,
      to,
      !isText(from)
        ? null
        : (text) => {
            if (include.includes(from) && !/^---\r?\n/.test(text)) {
              const title = path.posix.basename(from, '.md')
              text = writeNote({
                title,
                status: 'pending',
                soloslate: true,
                body: text.replace(/\r?\n$/, ''),
              })
            }
            const next = updateLinks(text, from, to, moves)
            if (legacyInboxes.includes(path.posix.dirname(from))) {
              try {
                parseNote(next)
              } catch (error) {
                throw Error(from + ': ' + error.message)
              }
            }
            return next
          },
    )
  }
  // A shared checkout may already contain migrated boards, while this user
  // still has private notes in a legacy inbox. Discovery omits managed boards.
  const boards = stateDir + '/Boards'
  const existingBoards = entries(root, boards)
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => ({ path: boards + '/' + entry.name }))
  const nested = new Map()
  function otherRepo(dir) {
    if (dir === '.') return false
    if (!nested.has(dir))
      nested.set(dir, !!stat(path.join(root, dir, '.git')) || otherRepo(path.posix.dirname(dir)))
    return nested.get(dir)
  }
  for (const { path: file } of [...discover(root).docs, ...existingBoards]) {
    if (
      moves.has(file) ||
      !/\.(md|markdown|mdx|canvas)$/i.test(file) ||
      file.startsWith('.agents/skills/') ||
      legacyInboxes.includes(path.posix.dirname(file)) ||
      otherRepo(path.posix.dirname(file))
    )
      continue
    prepare(file, file, (text) => updateLinks(text, file, file, moves))
  }
  for (const { target, existing, text, custom } of skillFiles(root)) {
    if (existing !== null && existing !== text && !custom)
      prepare(target, target, (old) => (old === existing ? text : old))
  }
  return { root, moves, folders, changes }
}

function removeEmpty(dir) {
  try {
    fs.rmdirSync(dir)
  } catch (error) {
    if (!['ENOTEMPTY', 'EEXIST', 'ENOENT'].includes(error.code)) throw error
  }
}

// Keep originals in a private journal until every destination exists. Exclusive
// creation protects concurrent writes. On error roll back without overwriting
// another editor's work; retain the journal if recovery needs human review.
export function applyMigration({ root, changes, folders }) {
  const stage = locate(root, journal, true)
  fs.mkdirSync(stage, { mode: 0o700 })
  const manifest = path.join(stage, 'manifest.json')
  const staged = [],
    written = []
  try {
    fs.writeFileSync(
      manifest,
      JSON.stringify(
        changes.map(({ from, to }) => ({ from, to })),
        null,
        2,
      ),
      { flag: 'wx', mode: 0o600 },
    )
    // Rollback uses exclusive hard links. Check support before touching a source.
    fs.linkSync(manifest, manifest + '.probe')
    fs.unlinkSync(manifest + '.probe')
    for (const change of changes) {
      const source = locate(root, change.from)
      const backup = path.join(stage, String(staged.length))
      check(revision(source) === change.version, 'File changed during migration: ' + change.from)
      fs.renameSync(source, backup)
      staged.push({ change, backup })
      check(revision(backup) === change.version, 'File changed during migration: ' + change.from)
    }
    for (const { change, backup } of staged) {
      const target = locate(root, change.to, true)
      if (change.content === undefined) fs.linkSync(backup, target)
      else {
        const prepared = backup + '.new'
        try {
          fs.writeFileSync(prepared, change.content, { flag: 'wx', mode: change.mode })
          fs.utimesSync(prepared, change.modified, change.modified)
          fs.linkSync(prepared, target)
        } finally {
          fs.rmSync(prepared, { force: true })
        }
      }
      written.push({ file: change.to, version: revision(target) })
    }
    for (const { change, backup } of staged)
      check(revision(backup) === change.version, 'File changed during migration: ' + change.from)
  } catch (error) {
    try {
      for (const { file, version } of written.reverse()) {
        const target = locate(root, file)
        check(revision(target) === version, 'Changed target: ' + file)
        fs.unlinkSync(target)
      }
      for (const { change, backup } of staged.reverse()) {
        fs.linkSync(backup, locate(root, change.from, true))
        fs.unlinkSync(backup)
      }
      fs.rmSync(manifest, { force: true })
      fs.rmdirSync(stage)
    } catch (recovery) {
      throw Error(error.message + '. Inspect originals in ' + journal + ': ' + recovery.message)
    }
    throw error
  }
  for (const { backup } of staged) fs.unlinkSync(backup)
  fs.unlinkSync(manifest)
  fs.rmdirSync(stage)
  for (const dir of [...folders].sort((a, b) => b.length - a.length)) removeEmpty(path.join(root, dir))
}
