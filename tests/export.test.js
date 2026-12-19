import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { project } from '../server/project.js'
import { exportSnapshot } from '../server/snapshot.js'
import { serve } from '../server/http.js'

const bin = fileURLToPath(new URL('../bin/cli.js', import.meta.url))
function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slate-export-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const write = (file, text) => fs.writeFileSync(path.join(root, file), text)
  fs.mkdirSync(path.join(root, 'SoloSlate/Boards'), { recursive: true })
  write(
    'SoloSlate/Boards/project.md',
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
    assert.equal(path.dirname(file), root)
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
  assert.throws(() => run('doc', 'brief.md', '--format', 'png'), /html or pdf/)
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
