#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { project } from '../server/project.js'
import { check, exportsDir, locate, stateDir } from '../server/files.js'
import { applyMigration, planMigration } from '../server/migration.js'
import { serve } from '../server/http.js'

const help = `SoloSlate • run from the project directory
  soloslate [serve] [--port 4317] [--no-open]    Start local web app
  soloslate migrate [--dry-run | --yes]          Move legacy files to .soloslate/
    --include-note <path>  Import a specific plain legacy inbox note (repeatable)
  soloslate init [--skill]                       Seed a board from existing docs
  soloslate skill                                Install four project skills
  soloslate scan [category]                      List documents grouped by kind
  soloslate boards                               List board files and columns
  soloslate canvases                             List diagram paths and sizes
  soloslate pending                              List ideas awaiting review
  soloslate note "Title" ["Body"]                Capture an idea
  soloslate check                                Validate workspace files and links
  soloslate export <board|doc|canvas> <key-or-path> [--format html|pdf|png] [-o file]
    Defaults to timestamped HTML in .soloslate/Exports/. Never overwrites.
    --label <label>    Include only matching board cards
    --no-details       Omit card bodies
    --include-doc <project-path>    Embed a linked board or canvas document (repeatable)
    --preview          Print a static HTML preview to stdout (--json for selection summary)
    PDF and PNG require Chrome, Edge or Chromium (CHROMIUM_PATH).
  Add --root <directory> to target another project. Use --json for lists.`

async function migrate(root, cmd, options) {
  const include = options['include-note'] || []
  check(
    cmd === 'migrate' || !(options.yes || options['dry-run'] || include.length),
    'Migration flags require the migrate command',
  )
  check(!(options.yes && options['dry-run']), 'Choose either --yes or --dry-run')
  const plan = planMigration(root, include)
  if (!plan) {
    if (cmd === 'migrate') console.error('No legacy SoloSlate files to migrate.')
    return
  }
  const { changes, moves } = plan
  console.error('Legacy SoloSlate workspace in ' + root)
  console.error(
    'Move ' +
      moves.size +
      ' files to ' +
      stateDir +
      '/ and update ' +
      (changes.length - moves.size) +
      ' related files in place.',
  )
  const sources = new Map()
  for (const file of moves.keys()) {
    const folder = file.startsWith('SoloSlate/') ? 'SoloSlate' : path.posix.dirname(file)
    sources.set(folder, (sources.get(folder) || 0) + 1)
  }
  if (!options['dry-run'])
    for (const [folder, count] of sources)
      console.error(
        '  ' + folder + '/ → ' + stateDir + (folder === 'SoloSlate' ? '/' : '/Inbox/') + ' (' + count + ')',
      )
  for (const { from, to } of changes)
    if (from === to || options['dry-run']) console.error(from === to ? 'Update ' + from : from + ' → ' + to)
  if (options['dry-run']) return
  if (!options.yes) {
    const retry = 'For the old layout use npx soloslate@0.5.2.'
    check(
      process.stdin.isTTY,
      'Migration requires consent. Review with soloslate migrate --dry-run, then run soloslate migrate --yes. ' +
        retry,
    )
    console.error('Close older servers and pause edits first. Check your Git ignore rules for .soloslate/.')
    const rl = createInterface({ input: process.stdin, output: process.stderr })
    let answer
    try {
      rl.on('SIGINT', () => rl.close())
      rl.setPrompt('Migrate to .soloslate/ now? [y/N] ')
      rl.prompt()
      for await (const line of rl) {
        answer = line.trim()
        break
      }
    } finally {
      rl.close()
    }
    check(/^y(es)?$/i.test(answer || ''), 'Migration cancelled. No files changed. ' + retry)
  }
  applyMigration(plan)
  console.error('Migration complete. Run soloslate check to verify links.')
}

async function main() {
  const {
    values: v,
    positionals: [cmd = 'serve', arg, body, ...extra],
  } = parseArgs({
    allowPositionals: true,
    options: {
      root: { type: 'string' },
      format: { type: 'string' },
      label: { type: 'string' },
      'no-details': { type: 'boolean' },
      'include-doc': { type: 'string', multiple: true },
      preview: { type: 'boolean' },
      output: { type: 'string', short: 'o' },
      port: { type: 'string' },
      'no-open': { type: 'boolean' },
      skill: { type: 'boolean' },
      yes: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      'include-note': { type: 'string', multiple: true },
      help: { type: 'boolean', short: 'h' },
      json: { type: 'boolean' },
    },
  })
  if (v.help || cmd === 'help') return console.log(help)
  check(
    [
      'serve',
      'init',
      'migrate',
      'skill',
      'skills',
      'scan',
      'boards',
      'canvases',
      'pending',
      'note',
      'check',
      'export',
    ].includes(cmd),
    help,
  )
  check(cmd !== 'migrate' || !arg, 'Usage: soloslate migrate [--dry-run | --yes] [--include-note <path>]')
  const p = project(v.root || process.cwd())
  await migrate(p.root, cmd, v)
  if (cmd === 'migrate') return
  if (cmd === 'export') {
    check(
      body && !extra.length,
      'Usage: soloslate export <board|doc|canvas> <key-or-path> [--format html|pdf|png] [-o file]',
    )
    const { exportSnapshot, previewSnapshot } = await import('../server/snapshot.js')
    const suffix = v.output && path.extname(v.output).slice(1).toLowerCase()
    const format = v.format ?? suffix ?? 'html'
    check(v.output === undefined || suffix === format, 'Output extension must match the format')
    check(v.label === undefined || v.label.replace(/^#/, '').trim(), 'Provide a label')
    const options = {
      label: v.label?.replace(/^#/, '') || '',
      details: !v['no-details'],
      documents: v['include-doc'] || [],
    }
    if (v.preview) {
      check(v.output === undefined, 'Preview writes to stdout. Omit --output.')
      const { html, links, count } = previewSnapshot(p, arg, body, format, options)
      return console.log(v.json ? JSON.stringify({ type: arg, format, count, options, links }) : html)
    }
    const { filename, bytes, links } = await exportSnapshot(p, arg, body, format, options)
    for (const link of links) if (!link.available) console.warn('Unavailable reference: ' + link.path)
    const output =
      v.output === undefined ? locate(p.root, exportsDir + '/' + filename, true) : path.resolve(v.output)
    fs.writeFileSync(output, bytes, { flag: 'wx', mode: 0o600 })
    return console.log(v.json ? JSON.stringify({ output, format }) : output)
  }
  if (cmd === 'serve') {
    const port = Number(v.port ?? 4317)
    check(Number.isInteger(port) && port >= 0 && port < 65536, 'Invalid port')
    const running = await serve(p, port).catch((e) => {
      if (!v.port && e.code === 'EADDRINUSE') return serve(p, 0)
      throw e
    })
    console.log('SoloSlate • ' + p.root + '\n' + running.url)
    if (!v['no-open']) {
      const [program, ...args] =
        process.platform === 'win32'
          ? ['cmd', '/c', 'start', '']
          : process.platform === 'darwin'
            ? ['open']
            : ['xdg-open']
      const child = spawn(program, [...args, running.url], { stdio: 'ignore', detached: true })
      child.on('error', () => console.log('Open the URL above in a browser.'))
      child.unref()
    }
    for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => running.close())
    return
  }
  if (cmd === 'init')
    console.log(
      p.init().existing ? 'Kept existing project board' : 'Created ' + stateDir + '/Boards/project.md',
    )
  if (cmd === 'skill' || cmd === 'skills' || (cmd === 'init' && v.skill)) {
    const { targets, kept } = p.installSkill()
    for (const file of targets) console.log('Ready ' + file)
    for (const file of kept) console.warn('Kept existing custom skill ' + file)
    return
  }
  if (cmd === 'init') return
  if (cmd === 'note') return console.log(p.note({ title: arg, body: body || '', status: 'pending' }).ref)
  const { docs, notes, boards, canvases, warnings } = p.snapshot()
  if (cmd === 'check') {
    const refs = new Set([...docs, ...notes].map((d) => d.path || d.ref))
    for (const b of boards)
      for (const col of b.data.columns)
        for (const card of col.cards)
          if (card.ref && !refs.has(card.ref)) warnings.push(b.ref + ' • missing ' + card.ref)
    for (const c of canvases)
      for (const node of c.data.nodes)
        if (node.type === 'file' && /\.md$/i.test(node.file) && !refs.has(node.file))
          warnings.push(c.ref + ' • missing ' + node.file)
    for (const n of notes)
      if (n.data.plan && !refs.has(n.data.plan)) warnings.push(n.ref + ' • missing ' + n.data.plan)
    console.log(
      docs.length +
        ' documents, ' +
        boards.length +
        ' boards, ' +
        canvases.length +
        ' canvases, ' +
        notes.length +
        ' notes',
    )
    for (const w of warnings) console.error(w)
    if (warnings.length) process.exitCode = 1
    return
  }
  let rows
  if (cmd === 'scan')
    rows = docs
      .filter((d) => !arg || d.category.toLowerCase() === arg.toLowerCase())
      .map(({ category, path, title }) => ({ category, path, title }))
      .sort((a, b) => a.category.localeCompare(b.category))
  else if (cmd === 'pending')
    rows = notes
      .filter((n) => ['pending', 'clarifying'].includes(n.data.status))
      .map((n) => ({ status: n.data.status, path: n.ref, title: n.data.title }))
  else if (cmd === 'canvases')
    rows = canvases.map((c) => ({ path: c.ref, nodes: c.data.nodes.length, edges: c.data.edges.length }))
  else if (cmd === 'boards')
    rows = boards.map((b) => ({
      path: b.ref,
      name: b.data.name,
      columns: b.data.columns.map((c) => c.name).join(' / '),
    }))
  else throw Error(help)
  if (v.json) console.log(JSON.stringify(rows))
  else for (const row of rows) console.log(Object.values(row).join('\t'))
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
