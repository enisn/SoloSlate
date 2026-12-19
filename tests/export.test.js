import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { project } from '../server/project.js'
import { exportSnapshot, previewSnapshot } from '../server/snapshot.js'
import { serve } from '../server/http.js'

const bin = fileURLToPath(new URL('../bin/cli.js', import.meta.url))
function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slate-export-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const write = (file, text) => fs.writeFileSync(path.join(root, file), text)
  fs.mkdirSync(path.join(root, '.soloslate/Boards'), { recursive: true })
  write(
    '.soloslate/Boards/project.md',
    '---\nkanban-plugin: board\ntitle: "March <Plan>"\n---\n## Done\n- [x] [[brief.md]] #ship\n    Card detail\n- [ ] </script><script>bad()</script>',
  )
  write('brief.md', '# Journey\n\nPrivate body')
  write(
    'map.canvas',
    JSON.stringify({
      nodes: [{ type: 'file', file: 'brief.md', id: 'file', x: -50, y: 12, width: 150, height: 100 }],
    }),
  )
  write('.gitignore', 'secret.md')
  write('secret.md', 'Excluded')
  const run = (...args) =>
    execFileSync(process.execPath, [bin, 'export', ...args], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, TZ: 'Asia/Kathmandu' },
      stdio: 'pipe',
    }).trim()
  return { root, run, p: project(root) }
}
const cases = [
  ['doc', 'brief.md'],
  ['board', 'project'],
  ['canvas', 'map.canvas'],
]

test('CLI exports a self-contained copy with fractional zone offset, without overwriting files', (t) => {
  const { root, run } = setup(t)
  for (const [type, key] of cases) {
    const file = run(type, key)
    assert.equal(path.dirname(file), path.join(root, '.soloslate/Exports'))
    assert.match(path.basename(file), /_\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d\+0545\.html$/)
    const html = fs.readFileSync(file, 'utf8')
    assert.match(html, /datetime="[^"]+Z"/)
    assert.match(html, /UTC\+05:45 · Asia\/Kath?mandu/)
    assert.match(html, /Journey/)
    assert(!html.includes(root))
    if (type !== 'doc') {
      assert.match(html, /Journey · brief.md/)
      assert.doesNotMatch(html, /Private body/)
    }
    if (type === 'board') {
      assert.match(html, /Card detail/)
      assert.match(html, /March &lt;Plan&gt;/)
      assert.doesNotMatch(html, /<script>bad/)
    }
  }
  run('doc', 'brief.md', '-o', 'saved.html')
  assert.throws(() => run('board', 'project', '-o', 'saved.html'), /EEXIST/)
  assert.match(fs.readFileSync(path.join(root, 'saved.html'), 'utf8'), /Private body/)
  assert.throws(() => run('doc', 'secret.md'), /excluded/)
  assert.throws(() => run('doc', 'brief.md', '--format', 'zip'), /html, pdf or png/)
})

test('HTTP requires local client and restricts selection to one discovered item', async (t) => {
  const { p } = setup(t)
  const app = await serve(p)
  try {
    const send = (key, local = true) =>
      fetch(app.url + '/api/export', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-soloslate': local ? '1' : '0' },
        body: JSON.stringify({ key, data: { type: 'doc', format: 'html' } }),
      })
    assert.equal((await send('brief.md', false)).status, 403)
    for (const key of ['secret.md', '../brief.md', './brief.md']) assert.equal((await send(key)).status, 404)
    const result = await send('brief.md')
    assert.match(result.headers.get('content-disposition'), /^attachment; filename="journey_.*\.html"$/)
    assert.match(await result.text(), /Private body/)
    await assert.rejects(exportSnapshot(p, 'canvas', 'missing'), /missing/)
  } finally {
    await app.close()
  }
})

test('CLI creates PDFs for every item type', { skip: !process.env.CHROMIUM_PATH }, (t) => {
  const { run } = setup(t)
  for (const [type, key] of cases) {
    const file = run(type, key, '--format', 'pdf')
    assert.match(file, /\.pdf$/)
    assert.equal(fs.readFileSync(file).subarray(0, 5).toString(), '%PDF-')
  }
})

test('selection is applied before resolving document links, rendering or writing metadata', async (t) => {
  const { p, root, run } = setup(t)
  fs.appendFileSync(
    path.join(root, '.soloslate/Boards/project.md'),
    '\n- [ ] [[other.md]] #excluded\n- [ ] [[missing.md]] #ship\n',
  )
  fs.writeFileSync(path.join(root, 'other.md'), '# OtherTitle\nDoNotShare')
  const args = ['board', 'project', '--label', '#SHIP', '--no-details', '--include-doc', 'brief.md']
  const summary = JSON.parse(run(...args, '--preview', '--json'))
  assert.equal(summary.count, 2)
  assert.deepEqual(summary.links, [
    { path: 'brief.md', available: true },
    { path: 'missing.md', available: false },
  ])
  const preview = run(...args, '--preview')
  const html = fs.readFileSync(run(...args), 'utf8')
  for (const copy of [preview, html]) {
    assert.doesNotMatch(copy, /Card detail|OtherTitle|other\.md|DoNotShare|#excluded|bad\(\)/)
    assert.match(copy, /Private body/)
    assert.match(copy, /href="#attachment-1"/)
  }
  assert.doesNotMatch(preview, /<script>/)
  assert.throws(() => run(...args, '--include-doc', 'other.md'), /linked/)
  assert.throws(() => run(...args, '--include-doc', 'missing.md'), /missing or excluded/)
  assert.throws(() => run('canvas', 'map', '--no-details'), /require a board/)
  assert.throws(() => run('board', 'project', '--label', 'absent'), /No cards/)
  const options = { documents: ['brief.md'] }
  const { revision } = previewSnapshot(p, 'canvas', 'map', 'html', options)
  const result = await exportSnapshot(p, 'canvas', 'map', 'html', options, revision)
  assert.match(result.bytes.toString(), /Private body/)
  fs.writeFileSync(path.join(root, 'brief.md'), '# Journey\nChanged after preview')
  await assert.rejects(exportSnapshot(p, 'canvas', 'map', 'html', options, revision), { status: 409 })
})

test(
  'PNG output includes each item type and rejects oversize images',
  { skip: !process.env.CHROMIUM_PATH },
  async (t) => {
    const { run, root, p } = setup(t)
    for (const [type, key] of cases) {
      const file = run(type, key, '-o', type + '.png')
      const bytes = fs.readFileSync(file)
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert(bytes.readUInt32BE(16) >= 840 && bytes.readUInt32BE(20) > 120)
    }
    fs.writeFileSync(path.join(root, 'huge.txt'), 'large\n'.repeat(1500))
    await assert.rejects(exportSnapshot(p, 'doc', 'huge.txt', 'png'), { status: 413 })
  },
)
