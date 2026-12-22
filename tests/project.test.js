import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { project } from '../server/project.js'
import { read, save } from '../server/files.js'
import { parseBoard, boardText } from '../server/formats.js'
import { serve } from '../server/http.js'

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soloslate-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return {
    root,
    app: project(root),
    write: (file, text) => save(root, file, text),
    cli: (...args) =>
      execFileSync(process.execPath, ['bin/cli.js', '--root', root, ...args], { encoding: 'utf8' }),
  }
}
test('discovery uses existing sources, skips build output and respects nested ignores', (t) => {
  const { app, root, write } = fixture(t)
  for (const file of [
    '.planning/ROADMAP.md',
    '.agents/skills/coaching/SKILL.md',
    '.ai/plans/scope.md',
    'docs/Specs/search.md',
    'CHANGELOG.md',
    'doc.htm',
    'notes.txt',
  ])
    write(file, '# A title\n\n- [ ] item\n- [x] done')
  write('.gitignore', 'private/\n')
  write('docs/.gitignore', '*.txt')
  for (const file of [
    'docs/temp.txt',
    'private/ROADMAP.md',
    'node_modules/README.md',
    '.obsidian/plugins/test/README.md',
    'Library/Cache.md',
  ])
    write(file, '# Skip')
  const before = fs.readdirSync(root)
  const { docs } = app.snapshot()
  assert.deepEqual(docs.map((d) => d.category).sort(), [
    'Documents',
    'Documents',
    'History',
    'Plans',
    'Roadmaps',
    'Skills',
    'Specs',
  ])
  assert.ok(docs.every((d) => d.done === 1 && d.total === 2))
  assert.deepEqual(fs.readdirSync(root), before)
})
test('seed and CLI skill installation are idempotent and never copy document bodies', (t) => {
  const { app, root, write, cli } = fixture(t)
  write('.planning/ROADMAP.md', '# Start\nOriginal content')
  cli('init', '--skill')
  const board = app.snapshot().boards[0]
  assert.equal(board.data.columns[0].cards[0].ref, '.planning/ROADMAP.md')
  assert(!read(root, board.ref).includes('Original content'))
  assert(read(root, '.agents/skills/soloslate/SKILL.md').includes('soloslate pending'))
  app.board({ ...board.data, name: 'Curated' }, board.key, board.rev)
  cli('init', '--skill')
  assert.equal(app.snapshot().boards[0].data.name, 'Curated')
  assert.equal(read(root, '.planning/ROADMAP.md'), '# Start\nOriginal content')
  cli('check')
})
test('Markdown preserves links, checked tasks and multiline content', () => {
  const cards = [
    { ref: 'docs/a.md' },
    { ref: 'docs/Hello #1.md' },
    { title: '[[literal]]' },
    { title: 'fix', body: 'one\n\ntwo', checked: true },
  ]
  assert.deepEqual(
    parseBoard(boardText({ name: 'A', columns: [{ name: 'Test', cards }] })).columns[0].cards.map(
      ({ line, ...card }) => card,
    ),
    cards,
  )
  assert.throws(() => parseBoard('---\nkanban-plugin: board\n---\n## Todo\nunsupported content'))
})
test('card labels round-trip as trailing hashtags without changing link targets, issue numbers or details', () => {
  const cards = [
    {
      title: 'Ship C# fix #123',
      labels: ['bug', 'priority/high', 'size/m'],
      checked: true,
      body: 'Keep #tags here\n#not-a-label',
    },
    { title: 'Show #literal', labels: ['Kış', 'ui_2'] },
    { title: 'Use \\#literal' },
    { title: '#feature' },
    { ref: 'docs/plan.md', labels: ['priority/low'] },
    { ref: 'docs/Plan #1.md', labels: ['i18n', 'harita/çalışma'] },
  ]
  const text = boardText({ name: 'Tasks', columns: [{ name: 'Now', cards }] })
  assert.match(text, /- \[x\] Ship C# fix #123 #bug #priority\/high #size\/m/)
  assert(text.includes('[[docs/plan.md]] #priority/low'))
  assert(text.includes('Show \\#literal #Kış #ui_2'))
  const parsed = parseBoard(text.replace('#bug ', '#bug #BUG ').replaceAll('\n', '\r\n'))
  assert.deepEqual(
    parsed.columns[0].cards.map(({ line, ...card }) => card),
    cards,
  )
  assert.equal(boardText(parsed), text)
  for (const card of parsed.columns[0].cards) assert(text.split('\n')[card.line - 1].startsWith('- ['))
})

test('labels belong to a board, not the file, and invalid label payloads cannot add tasks', (t) => {
  const { root, app, write } = fixture(t)
  write('plan.md', '# Plan')
  const board = (labels) => ({
    name: 'Release',
    version: 1,
    columns: [{ name: 'Next', cards: [{ ref: 'plan.md', labels }] }],
  })
  app.board(board(['priority/high', 'Bug', 'bug']), 'release')
  app.board(board(['priority/low']), 'future')
  const saved = app.snapshot().boards
  assert.deepEqual(saved.find((b) => b.key === 'release').data.columns[0].cards[0].labels, [
    'priority/high',
    'Bug',
  ])
  assert.deepEqual(saved.find((b) => b.key === 'future').data.columns[0].cards[0].labels, ['priority/low'])
  for (const labels of [
    null,
    'one',
    ['bad tag'],
    ['x\n- [ ] y'],
    ['#invalid'],
    ['/'],
    ['x//y'],
    ['123'],
    [{}],
  ]) {
    assert.throws(() => app.board(board(labels), 'broken'), /Invalid card labels/)
  }
  assert.equal(read(root, 'plan.md'), '# Plan')
  assert.equal(read(root, '.soloslate/Boards/broken.md'), null)
})
test('two boards share a source, survive a reload and reject a stale write', (t) => {
  const { app, root, write } = fixture(t)
  write('plan.md', '# Original')
  const data = {
    version: 1,
    name: 'Product',
    columns: [
      { name: 'Next', cards: [{ ref: 'plan.md' }] },
      { name: 'Done', cards: [] },
    ],
  }
  const a = app.board(data, 'a'),
    b = app.board(data, 'b')
  data.columns.reverse()
  app.board(data, a.key, a.rev)
  assert.throws(() => app.board(data, a.key, a.rev), { status: 409 })
  const state = project(root).snapshot()
  assert.equal(state.boards[0].data.columns[1].cards[0].ref, 'plan.md')
  assert.equal(state.boards[1].rev, b.rev)
  assert.equal(read(root, 'plan.md'), '# Original')
})
test('unmanaged inbox notes remain untouched and promotion is in place', (t) => {
  const { app, root, write, cli } = fixture(t)
  write('Inbox/Other note.md', '# Other')
  write('plan.md', '# Existing')
  const ref = cli('note', 'Kış mevsimi', 'Details').trim()
  const n = app.snapshot().notes[0]
  assert.equal(n.ref, ref)
  assert.equal(n.data.titleSource, undefined)
  assert.match(cli('pending'), /Kış mevsimi/)
  const result = app.note({ ...n.data, status: 'planned', plan: 'plan.md' }, n.key, n.rev)
  assert.equal(result.ref, n.ref)
  assert.equal(cli('pending'), '')
  assert.equal(app.snapshot().docs.length, 3)
  assert.throws(() => app.note(n.data, n.key, n.rev), { status: 409 })
  assert.equal(read(root, 'Inbox/Other note.md'), '# Other')
  assert.equal(read(root, 'plan.md'), '# Existing')
})
test('an existing JSON Canvas keeps extensions and negative coordinates', (t) => {
  const { app, write } = fixture(t)
  write(
    'Map.canvas',
    JSON.stringify({
      nodes: [{ id: 'a', type: 'text', text: 'first', x: -30, y: 2, width: 160, height: 100, color: '3' }],
      extra: 42,
    }),
  )
  const c = app.snapshot().canvases[0]
  c.data.nodes[0].y = 13
  app.canvas(c.data, c.key, c.rev)
  const result = app.snapshot().canvases[0].data
  assert.equal(result.nodes[0].x, -30)
  assert.equal(result.nodes[0].color, '3')
  assert.equal(result.extra, 42)
  assert.throws(() =>
    app.canvas({ ...result, edges: [{ id: 'e', fromNode: 'a', toNode: 'missing' }] }, c.key, c.rev),
  )
})
test('malformed files do not block other boards', (t) => {
  const { app, write } = fixture(t)
  write('.soloslate/Boards/invalid.md', 'bogus')
  write('outside.canvas', 'not JSON')
  app.init()
  const state = app.snapshot()
  assert.equal(state.warnings.length, 2)
  assert.equal(state.boards.length, 1)
})
test('reject path traversal, source replacement and symlinked parents', (t) => {
  const { app, root, write } = fixture(t)
  write('a.md', '# A')
  assert.throws(() => save(root, '../a.md', 'injected'))
  assert.throws(() => app.note({ title: 'B', status: 'pending', body: '' }, '../a'))
  assert.throws(() => app.canvas({ name: '../escape' }))
  fs.symlinkSync(root, path.join(root, '.soloslate'), 'dir')
  fs.symlinkSync(root, path.join(root, 'Inbox'), 'dir')
  assert.throws(() => app.init())
  assert.throws(() => app.note({ title: 'B', status: 'pending', body: '' }))
  assert.equal(read(root, 'a.md'), '# A')
})
test('document updates require a current, discovered Markdown file and preserve permissions', (t) => {
  const { app, write, root } = fixture(t)
  const rev = write('docs/plan.markdown', '# Plan')
  const file = path.join(root, 'docs/plan.markdown')
  fs.chmodSync(file, 0o640)
  const update = (key, revision) => app.updateDocument('# Updated', key, revision)
  assert.throws(() => update('docs/plan.markdown'), { status: 409 })
  assert.throws(() => update('new.md', null), { status: 404 })
  assert.throws(() => update('../plan.md', rev))
  assert.throws(() => update('preview.html', write('preview.html', 'Hello')))
  write('.gitignore', 'private.md\n')
  assert.throws(() => update('private.md', write('private.md', '# Private')), { status: 404 })
  const note = app.note({ body: 'Idea', status: 'pending' })
  assert.throws(() => update(note.ref, note.rev), /inbox note/)
  fs.symlinkSync(file, path.join(root, 'link.md'))
  assert.throws(() => update('link.md', rev), { status: 404 })
  const result = update('docs/plan.markdown', rev)
  assert.equal(read(root, 'docs/plan.markdown'), '# Updated')
  assert.equal(fs.statSync(file).mode & 0o777, 0o640)
  assert.throws(() => update('docs/plan.markdown', rev), { status: 409 })
  fs.chmodSync(file, 0o444)
  assert.throws(() => update('docs/plan.markdown', result.rev), { status: 403 })
})

test('localhost API only serves discovered documents and rejects foreign writes', async (t) => {
  const { app, write } = fixture(t)
  write('file.md', 'Hello')
  write('.env', 'PRIVATE')
  const server = await serve(app)
  try {
    const req = (route, opts) => fetch(server.url + '/api/' + route, opts)
    assert.equal((await req('document?path=.env')).status, 404)
    assert.equal((await req('document?path=../file.md')).status, 404)
    assert.deepEqual(await (await req('document?path=file.md')).json(), { text: 'Hello' })
    assert.equal((await req('init', { method: 'POST' })).status, 403)
    assert.equal(
      (
        await req('init', {
          method: 'POST',
          headers: {
            Origin: 'https://example.org',
            'X-SoloSlate': '1',
            'Content-Type': 'application/json',
          },
          body: '{}',
        })
      ).status,
      403,
    )
    assert.equal(app.snapshot().boards.length, 0)
  } finally {
    await server.close()
  }
})

test('quick notes use the local date and random IDs even for identical text', (t) => {
  const { app } = fixture(t)
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 2, 4, 0, 5) })
  const body = '\n# Harita fikri\n\nKış için bir taslak.\n'
  const note = app.note({ body, status: 'pending' })
  const copy = app.note({ body, status: 'pending' })
  assert.match(note.ref, /^\.soloslate\/Inbox\/2026-03-04-[a-f0-9]{8}\.md$/)
  assert.match(copy.ref, /^\.soloslate\/Inbox\/2026-03-04-[a-f0-9]{8}\.md$/)
  assert.notEqual(note.ref, copy.ref)
  assert.equal(app.snapshot().notes[0].data.title, 'Harita fikri')
  assert.equal(app.snapshot().notes[0].data.titleSource, 'auto')
  assert.equal(app.snapshot().notes[0].data.body, body)
  assert.throws(() => app.note({ body: '   ', status: 'pending' }))
})
test('editing a generated title clears its marker and keeps the original path', (t) => {
  const { app } = fixture(t)
  const { ref } = app.note({ body: 'Harita fikri', status: 'pending', extra: 42 })
  const first = app.snapshot().notes[0]
  app.note({ ...first.data, status: 'clarifying', body: 'New details' }, first.key, first.rev)
  const edited = app.snapshot().notes[0]
  assert.equal(edited.data.titleSource, 'auto')
  app.note({ ...edited.data, title: 'Offline maps' }, edited.key, edited.rev)
  const final = app.snapshot().notes[0]
  assert.equal(final.ref, ref)
  assert.equal(final.data.title, 'Offline maps')
  assert.equal(final.data.titleSource, undefined)
  assert.equal(final.data.body, 'New details')
  assert.equal(final.data.extra, 42)
})
test('capture leaves older title-based notes unmarked and byte-identical', (t) => {
  const { app, write, root } = fixture(t)
  const ref = '.soloslate/Inbox/Kış fikri.md'
  const text = '---\nsoloslate: true\ntitle: Kış fikri\nstatus: pending\n---\nKış fikri\n'
  write(ref, text)
  app.note({ body: 'Kış fikri', status: 'pending' })
  const old = app.snapshot().notes.find((n) => n.ref === ref)
  assert.equal(old.data.titleSource, undefined)
  assert.equal(read(root, ref), text)
})
test('skill pack is local and preserves customized guides', (t) => {
  const { app, write, root } = fixture(t)
  const custom = '.agents/skills/soloslate-docs/SKILL.md'
  write(custom, 'My guide')
  const result = app.installSkill()
  assert.deepEqual(result.kept, [custom])
  assert.equal(result.targets.length, 3)
  assert.equal(read(root, custom), 'My guide')
  assert.equal(app.snapshot().docs.filter((d) => d.category === 'Skills').length, 4)
})
test('a native watcher error activates disk polling until shutdown', async (t) => {
  const { liveUpdates } = await import('../server/live.js')
  const { EventEmitter, once } = await import('node:events')
  const emitter = new EventEmitter()
  emitter.close = async () => {}
  const changes = new EventEmitter()
  const modes = []
  t.mock.method(console, 'warn', () => {})
  const stop = liveUpdates(
    '/tmp',
    () => ({}),
    (mode) => {
      modes.push(mode)
      changes.emit('change')
    },
    { create: () => emitter, pollMs: 15 },
  )
  try {
    emitter.emit('error', new Error('watcher unavailable'))
    await once(changes, 'change', { signal: AbortSignal.timeout(1500) })
    assert.deepEqual(modes, ['poll', 'poll'])
  } finally {
    await stop()
  }
})
