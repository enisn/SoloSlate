import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { documentView } from '../server/snapshot-doc.js'

test('document snapshot keeps GFM formatting, anchors and read-only tasks', () => {
  const source = `---
secret: local
---
# Roadmap

[Progress](#progress)

## Progress
- [x] Ready
- [ ] Review

| Item | Size |
| --- | --- |
| A | S |

\`\`\`html
<script>example</script>
\`\`\``
  const { html } = documentView('.', { path: 'plan.md', title: 'Roadmap' }, source, () => true)
  assert.doesNotMatch(html, /secret|Roadmap|<script>/)
  assert.match(html, /<table>/)
  assert.match(html, /href="#doc-progress"/)
  assert.match(html, /id="doc-progress"/)
  assert.match(html, /&lt;script&gt;/)
  assert.equal(html.match(/<input[^>]*disabled/g).length, 2)
  assert.equal(html.match(/<input[^>]*checked/g).length, 1)
})

test('raw HTML cannot load remote resources, run scripts or provide editable fields', () => {
  const source = `<html><head><style>secret</style></head>
<body onload="alert()"><form><input value="secret"><textarea>secret</textarea></form>
<iframe src="//remote">secret</iframe><img src="https://remote/img.png" alt="Fallback">
<a href="file:///secret">Link</a><script>secret</script>
<p contenteditable>Body</p></body></html>`
  const { html } = documentView('.', { path: 'a.htm' }, source, () => true)
  assert.doesNotMatch(html, /secret|remote|onload|contenteditable|<input|<script|<iframe|href=/)
  assert.match(html, /Fallback/)
  assert.match(html, /<p>Body<\/p>/)
  const plain = documentView('.', { path: 'a.txt' }, '<script>text</script>', () => true)
  assert.match(plain.html, /&lt;script&gt;text&lt;\/script&gt;/)
})

test('images respect workspace paths, symlinks, nested ignores and size limits', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soloslate-doc-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.mkdirSync(path.join(root, 'docs'))
  fs.writeFileSync(path.join(root, 'docs/.gitignore'), 'ignored.png')
  fs.writeFileSync(path.join(root, 'docs/ignored.png'), 'ignored')
  fs.writeFileSync(path.join(root, 'example image.png'), 'sample')
  fs.writeFileSync(path.join(root, 'large.png'), Buffer.alloc(2 * 1024 * 1024 + 1))
  fs.symlinkSync(path.join(root, 'example image.png'), path.join(root, 'link.png'))
  const files = ['../example%20image.png', 'ignored.png', '../link.png', '../large.png', '../../outside.png']
  const { html } = documentView(root, { path: 'docs/a.md' }, files.map((f) => `![image](${f})`).join('\n'))
  assert.match(html, /src="data:image\/png;base64,c2FtcGxl"/)
  assert.equal(html.match(/<img/g).length, 1)
  assert.equal(html.match(/<em>image<\/em>/g).length, 4)
})
