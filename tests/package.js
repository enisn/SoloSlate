import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import manifest from '../package.json' with { type: 'json' }

// Exercise the exact artifact that will be published, outside the checkout.
const archive = path.resolve(process.argv[2] ?? `${manifest.name}-${manifest.version}.tgz`)
assert(fs.existsSync(archive), 'Run npm pack first, then npm run test:package')
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'soloslate-install-'))
const installed = path.join(cwd, 'node_modules', manifest.name)
const read = (file) => fs.readFileSync(path.join(installed, file), 'utf8')
try {
  fs.writeFileSync(path.join(cwd, 'package.json'), '{"private":true}')
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      'install',
      '--ignore-scripts',
      '--prefer-offline',
      '--no-audit',
      '--no-fund',
      '--no-save',
      archive,
    ],
    { cwd, stdio: 'inherit' },
  )

  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.version, manifest.version)
  assert.equal(pkg.license, 'MIT')
  assert(!pkg.private)
  assert.match(read('LICENSE'), /MIT License/)
  for (const view of ['board', 'canvas']) {
    const screenshot = `docs/screenshots/${view}.png`
    assert(fs.existsSync(path.join(installed, screenshot)))
    assert(read('README.md').includes(`/npm/${pkg.name}@${pkg.version}/${screenshot}`))
  }
  const notices = read('dist/THIRD-PARTY-NOTICES.md')
  for (const lib of ['@fontsource-variable/inter', 'lucide-react', 'react-dom', 'dompurify']) {
    assert(notices.includes('## ' + lib + ' - '), 'Missing notice for ' + lib)
  }
  for (const file of fs.readdirSync(installed, { recursive: true, withFileTypes: true })) {
    if (file.isDirectory()) continue
    const name = path.relative(installed, path.join(file.parentPath, file.name)).split(path.sep).join('/')
    assert(
      [
        'LICENSE',
        'README.md',
        'package.json',
        'bin/cli.js',
        'docs/screenshots/board.png',
        'docs/screenshots/canvas.png',
        'dist/index.html',
        'dist/THIRD-PARTY-NOTICES.md',
      ].includes(name) ||
        /^server\/[\w-]+\.js$/.test(name) ||
        /^dist\/assets\/[\w.-]+\.(js|css|svg|woff2)$/.test(name) ||
        /^\.agents\/skills\/soloslate(-docs|-canvas|-kanban)?\/SKILL\.md$/.test(name),
      'Unexpected package file: ' + name,
    )
  }

  const bin = path.join(
    cwd,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'soloslate.cmd' : 'soloslate',
  )
  assert(fs.existsSync(bin))
  const cli = (...args) =>
    execFileSync(process.execPath, [path.join(installed, pkg.bin.soloslate), ...args], {
      cwd,
      encoding: 'utf8',
    })
  fs.writeFileSync(path.join(cwd, 'ROADMAP.md'), '# Release plan\n')
  assert.match(cli('scan', 'Roadmaps'), /Release plan/)
  cli('init', '--skill')
  for (const suffix of ['', '-docs', '-kanban', '-canvas']) {
    const file = '.agents/skills/soloslate' + suffix + '/SKILL.md'
    assert.equal(fs.readFileSync(path.join(cwd, file), 'utf8'), read(file))
  }
  assert.match(cli('check'), /1 boards/)
  fs.renameSync(path.join(cwd, '.soloslate'), path.join(cwd, 'SoloSlate'))
  fs.mkdirSync(path.join(cwd, 'Inbox'))
  fs.writeFileSync(
    path.join(cwd, 'Inbox', 'Old.md'),
    '---\nsoloslate: true\ntitle: Old\nstatus: pending\n---\nBody\n',
  )
  cli('migrate', '--yes')
  assert(!fs.existsSync(path.join(cwd, 'SoloSlate')))
  assert(!fs.existsSync(path.join(cwd, 'Inbox')))
  assert.match(cli('check'), /1 boards, 0 canvases, 1 notes/)
  assert.equal(JSON.parse(cli('pending', '--json'))[0].path, '.soloslate/Inbox/Old.md')
  const snapshot = cli('export', 'board', 'project').trim()
  assert.match(fs.readFileSync(snapshot, 'utf8'), /Read-only board snapshot/)

  const load = (name) => import(pathToFileURL(path.join(installed, 'server', name + '.js')))
  const { serve } = await load('http')
  const { project } = await load('project')
  const app = project(cwd)
  const board = app.snapshot().boards[0]
  const linked = board.data.columns[0].cards[0]
  linked.labels = ['priority/high', 'size/m']
  app.board(board.data, board.key, board.rev)
  assert.deepEqual(app.snapshot().boards[0].data.columns[0].cards[0].labels, linked.labels)
  assert.equal(fs.readFileSync(path.join(cwd, 'ROADMAP.md'), 'utf8'), '# Release plan\n')
  const server = await serve(app)
  try {
    const html = await (await fetch(server.url)).text()
    const assets = [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
    assert(assets.some((a) => a.endsWith('.js')) && assets.some((a) => a.endsWith('.css')))
    for (const asset of assets) {
      const res = await fetch(server.url + asset)
      assert.equal(res.status, 200, asset)
      await res.arrayBuffer()
    }
  } finally {
    await server.close()
  }
  console.log(`Verified ${pkg.name}@${pkg.version} in a clean project`)
} finally {
  fs.rmSync(cwd, { recursive: true, force: true })
}
