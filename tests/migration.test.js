import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { project } from '../server/project.js'
import { planMigration, applyMigration } from '../server/migration.js'
import { read, save } from '../server/files.js'
import { boardText } from '../server/formats.js'

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soloslate-upgrade-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return {
    root,
    write: (ref, text) => save(root, ref, text),
    load: (ref) => read(root, ref),
    run: (...args) =>
      spawnSync(process.execPath, ['bin/cli.js', '--root', root, ...args], { encoding: 'utf8' }),
  }
}
const note = '---\r\nsoloslate: true\r\ntitle: Idea\r\nstatus: pending\r\n---\r\nBody\r\n'
const board = 'SoloSlate/Boards/a.md'
const boardBody = boardText({
  name: 'Test',
  columns: [
    {
      name: 'Next',
      cards: [
        { ref: 'Inbox/One.md', labels: ['priority/high'], body: 'See [[SoloSlate/Plans/A.md|my plan]]' },
        { ref: 'Docs/Inbox/Ü #2.md', checked: true },
      ],
    },
  ],
})

test('fresh workspace uses one hidden tree even with gitignore and existing ordinary inboxes', (t) => {
  const { root, write, run, load } = fixture(t)
  write('.gitignore', '/.soloslate/\n')
  write('Inbox/Ordinary.md', '# Test\n---\nsoloslate: true\n---')
  write('docs/inbox/Keep.md', 'Personal')
  assert.equal(run('scan').status, 0)
  assert(!fs.existsSync(path.join(root, '.soloslate')))
  assert.equal(run('init').status, 0)
  assert.equal(run('note', 'Idea').status, 0)
  const app = project(root)
  app.canvas({ name: 'Architecture' })
  const s = app.snapshot()
  assert.equal(s.boards[0].ref, '.soloslate/Boards/project.md')
  assert.match(s.notes[0].ref, /^\.soloslate\/Inbox\/\d{4}-\d{2}-\d{2}-[a-f0-9]{8}\.md$/)
  assert.equal(s.notes[0].data.title, 'Idea')
  assert.equal(s.canvases[0].ref, '.soloslate/Canvases/Architecture.canvas')
  assert.equal(load('Inbox/Idea.md'), null)
  assert.equal(load('docs/inbox/Keep.md'), 'Personal')
  const output = run('export', 'board', 'project').stdout.trim()
  assert.equal(path.dirname(output), path.join(root, '.soloslate/Exports'))
  assert(!app.snapshot().docs.some((d) => d.path.includes('Exports/')))
  assert.equal(planMigration(root), null)
})

test('CLI refusal, preview and idempotent migration of linked workspace, mixed inboxes, and installed skills', (t) => {
  const { root, write, run, load } = fixture(t)
  write(board, boardBody)
  write('SoloSlate/Plans/A.md', 'See `Inbox/One.md`. Read [[Inbox/One#Notes]] and [doc](../../README.md).')
  write('SoloSlate/Roadmap.md', '[[SoloSlate/Plans/A.md]]')
  write(
    'Inbox/One.md',
    note.replace('status: pending', 'status: planned\r\nplan: "SoloSlate/Plans/A.md"') +
      '[source](../README.md)\r\n',
  )
  write('Inbox/Ordinary.md', 'My untouched note')
  write('Docs/Inbox/Ü #2.md', note)
  write('README.md', '[open](Inbox/One.md#details) [web](https://test.org/Inbox/One.md)')
  write(
    'SoloSlate/Canvases/map.canvas',
    '{"nodes":[{"id":"x","x":1,"y":2,"width":4,"height":5,"type":"file","file":"Inbox/One.md"}],"custom":true}',
  )
  write(
    'map.canvas',
    '{"nodes":[{"id":"x","x":1,"y":2,"width":4,"height":5,"type":"text","text":"[[Inbox/One.md]]"}]}',
  )
  write('.agents/skills/soloslate/SKILL.md', 'custom `Inbox/One.md`')
  const blocked = run('note', 'No')
  assert.equal(blocked.status, 1)
  assert.match(blocked.stderr, /soloslate@0\.5\.2/)
  assert.equal(run('migrate', '--dry-run').status, 0)
  assert.equal(load(board), boardBody)
  assert(!fs.existsSync(path.join(root, '.soloslate')))
  const result = run('migrate', '--yes')
  assert.equal(result.status, 0, result.stderr)
  const state = project(root).snapshot()
  assert.deepEqual(state.warnings, [])
  assert.equal(state.notes.length, 2)
  const cards = state.boards[0].data.columns[0].cards
  assert.equal(cards[0].ref, '.soloslate/Inbox/One.md')
  assert.deepEqual(cards[0].labels, ['priority/high'])
  assert.equal(cards[0].body, 'See [[.soloslate/Plans/A.md|my plan]]')
  assert.equal(cards[1].ref, '.soloslate/Inbox/Ü #2.md')
  assert(cards[1].checked)
  assert.equal(
    load('.soloslate/Inbox/One.md'),
    note.replace('status: pending', 'status: planned\r\nplan: ".soloslate/Plans/A.md"') +
      '[source](../../README.md)\r\n',
  )
  assert.equal(
    load('.soloslate/Plans/A.md'),
    'See `.soloslate/Inbox/One.md`. Read [[.soloslate/Inbox/One#Notes]] and [doc](../../README.md).',
  )
  assert.equal(
    load('README.md'),
    '[open](.soloslate/Inbox/One.md#details) [web](https://test.org/Inbox/One.md)',
  )
  assert.equal(load('Inbox/Ordinary.md'), 'My untouched note')
  assert.equal(load('.agents/skills/soloslate/SKILL.md'), 'custom `Inbox/One.md`')
  assert.equal(load('.agents/skills/soloslate-kanban/SKILL.md'), null)
  assert(state.canvases.find((c) => c.data.custom).data.nodes[0].file === '.soloslate/Inbox/One.md')
  assert.match(load('map.canvas'), /\[\[\.soloslate\/Inbox\/One.md\]\]/)
  assert(!fs.existsSync(path.join(root, 'SoloSlate')))
  assert(!fs.existsSync(path.join(root, 'Docs/Inbox')))
  assert.equal(run('check').status, 0)
  assert.equal(planMigration(root), null)
  assert.equal(run('migrate', '--yes').status, 0)
})

test('only explicitly selected plain notes are imported, including a notes-only project', (t) => {
  const { root, write, load, run } = fixture(t)
  write('inbox/Plain note.md', '# Plain note\n\nFirst line\n')
  write('docs/inbox/Managed.md', note)
  write('docs/Other.md', 'untouched')
  assert.throws(() => planMigration(root, ['docs/Other.md']), /legacy inbox note/)
  const outcome = run('migrate', '--yes', '--include-note', 'inbox/Plain note.md')
  assert.equal(outcome.status, 0, outcome.stderr)
  assert.equal(project(root).snapshot().notes.length, 2)
  assert.equal(load('docs/Other.md'), 'untouched')
  assert.match(load('.soloslate/Inbox/Plain note.md'), /---\n# Plain note\n\nFirst line\n$/)
  assert.equal(load('.soloslate/Inbox/Managed.md'), note)
  assert.equal(run('migrate', '--yes', '--include-note', 'inbox/Plain note.md').status, 0)
})

test('a shared hidden board follows private legacy notes without touching another checkout', (t) => {
  const { root, write, load } = fixture(t)
  write('.soloslate/Boards/a.md', boardBody)
  write('Inbox/One.md', note)
  write('Docs/Inbox/Ü #2.md', note)
  fs.mkdirSync(path.join(root, 'SoloSlate/.git'), { recursive: true })
  write('SoloSlate/Boards/unrelated.md', 'other project [[Inbox/One.md]]')
  applyMigration(planMigration(root))
  assert.equal(load('SoloSlate/Boards/unrelated.md'), 'other project [[Inbox/One.md]]')
  const cards = project(root).snapshot().boards[0].data.columns[0].cards
  assert.deepEqual(
    cards.map((c) => c.ref),
    ['.soloslate/Inbox/One.md', '.soloslate/Inbox/Ü #2.md'],
  )
})

test('aborts on duplicate destinations, links, malformed notes and interrupted migrations', (t) => {
  const { root, write, load } = fixture(t)
  write('Inbox/a.md', note)
  write('Docs/Inbox/a.md', note)
  assert.throws(() => planMigration(root), /overwrite/)
  fs.unlinkSync(path.join(root, 'Docs/Inbox/a.md'))
  write('.soloslate/Inbox/a.md', 'keep')
  assert.throws(() => planMigration(root), /overwrite/)
  assert.equal(load('.soloslate/Inbox/a.md'), 'keep')
  fs.unlinkSync(path.join(root, '.soloslate/Inbox/a.md'))
  write('Inbox/b.md', note.replace('pending', 'wrong'))
  assert.throws(() => planMigration(root), /Unknown note status/)
  fs.unlinkSync(path.join(root, 'Inbox/b.md'))
  fs.mkdirSync(path.join(root, 'SoloSlate'))
  fs.symlinkSync(root, path.join(root, 'SoloSlate/Boards'), 'dir')
  assert.throws(() => planMigration(root), /link/)
  write('.soloslate/.migration/manifest.json', '[]')
  assert.throws(() => planMigration(root), /Interrupted/)
  assert.equal(load('Inbox/a.md'), note)
})

test('a stale source or concurrent destination rolls earlier files back and permits a retry', (t) => {
  const { root, write, load } = fixture(t)
  write(board, boardBody)
  write('Inbox/One.md', note)
  const first = planMigration(root)
  fs.appendFileSync(path.join(root, 'Inbox/One.md'), 'new edit')
  assert.throws(() => applyMigration(first), /changed/)
  assert.equal(load(board), boardBody)
  assert.equal(load('Inbox/One.md'), note + 'new edit')
  const second = planMigration(root)
  write('.soloslate/Inbox/One.md', 'concurrent')
  assert.throws(() => applyMigration(second), /EEXIST/)
  assert.equal(load('.soloslate/Boards/a.md'), null)
  assert.equal(load(board), boardBody)
  assert.equal(load('Inbox/One.md'), note + 'new edit')
  assert.equal(load('.soloslate/Inbox/One.md'), 'concurrent')
  fs.unlinkSync(path.join(root, '.soloslate/Inbox/One.md'))
  applyMigration(planMigration(root))
  assert.equal(planMigration(root), null)
  assert.equal(load('.soloslate/Inbox/One.md'), note + 'new edit')
})
