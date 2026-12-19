// Build public examples from a blank directory. Never screenshot the developer's workspace.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { project } from '../server/project.js'
import { serve } from '../server/http.js'

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'solo-demo-'))
const root = path.join(scratch, 'Trailbook')
const files = {
  'README.md':
    '# Trailbook\n\nA pocket journal for weekend hikes. Plan a walk, save the trail and record what you see along the way.',
  '.planning/ROADMAP.md':
    '# Summer roadmap\n\n## First field test\n\n- [x] Import a trail\n- [x] Save a route\n- [ ] Follow a trail without signal\n- [ ] Export a hike',
  'docs/Plans/Offline.md':
    '# Offline trail maps\n\nSave a map before you leave home.\n\n- [x] Choose the map area\n- [x] Estimate the download size\n- [ ] Save tiles locally\n- [ ] Test in airplane mode',
  'docs/Plans/Journal.md':
    '# Field journal\n\n- [x] Timestamp entries\n- [ ] Attach photos\n- [ ] Add waypoints',
  'docs/Plans/Export.md': '# Export a hike\n\n- [ ] Export a GPX file\n- [ ] Share a route with friends',
  'docs/Specs/Import.md': '# GPX import\n\n- [x] Read track points\n- [x] Show elevation',
  'docs/Specs/Routes.md': '# Saved routes\n\n- [x] Name a route\n- [x] Pin a favorite',
  'docs/Specs/Sync.md': '# Sync after reconnecting\n\n- [x] Queue local edits\n- [ ] Keep conflicting notes',
  '.ai/review.md':
    '# Field test checklist\n\n- [ ] Try airplane mode on the ridge\n- [ ] Check battery use after two hours',
  'CHANGELOG.md':
    '# Release notes\n\n## First preview\n\nImport a trail from a GPX file and save it to your list.',
}
const archive = (name) => {
  const out = path.join(scratch, name + '.zip')
  execFileSync('zip', ['-Xqr', out, 'Trailbook'], { cwd: scratch })
  fs.copyFileSync(out, 'site/' + name + '.zip')
}
const write = (ref, body) => {
  fs.mkdirSync(path.dirname(path.join(root, ref)), { recursive: true })
  fs.writeFileSync(path.join(root, ref), body + '\n')
}

let server, browser
try {
  for (const [ref, text] of Object.entries(files)) write(ref, text)
  archive('trailbook')
  const app = project(root)
  server = await serve(app)
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({
    viewport: { width: 1460, height: 750 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(6500)
  const open = async (route, selector) => {
    await page.goto(server.url + '/#' + route)
    await page.locator(selector).last().waitFor()
    await page.evaluate(() => document.fonts.ready)
  }
  const shot = async (name) =>
    page.screenshot({ path: 'docs/screenshots/' + name + '.png', animations: 'disabled' })
  await open('docs', 'a[href^="#doc/"]')
  await shot('documents')
  await page.getByRole('button', { name: 'Build from docs' }).click()
  await page.locator('.card').last().waitFor()
  const board = app.snapshot().boards[0]
  const cols = board.data.columns
  const move = (ref, to) => {
    const from = cols[1].cards
    const index = from.findIndex((c) => c.ref === ref)
    if (index === -1) return cols[to].cards.push({ ref })
    cols[to].cards.push(...from.splice(index, 1))
  }
  move('docs/Plans/Offline.md', 2)
  move('docs/Specs/Import.md', 3)
  move('docs/Specs/Routes.md', 3)
  cols[2].cards.push({ ref: '.ai/review.md' })
  cols[3].cards.push({ ref: 'CHANGELOG.md' })
  cols[2].cards[0].labels = ['priority/high', 'size/m']
  app.board(board.data, board.key, board.rev)
  const note = (body, status = 'pending') => app.note({ body, status })
  note('Show the elevation profile\nFlag steep climbs before the hike.', 'clarifying')
  note('Share a trail with friends\nSend the route without the private journal.')
  const node = (id, x, y, content) => ({ id, x, y, width: 262, height: 142, ...content })
  const edges = [
    ['route', 'offline'],
    ['route', 'journal'],
    ['offline', 'field'],
    ['journal', 'sync'],
    ['field', 'finish'],
    ['sync', 'finish'],
  ]
  write(
    '.soloslate/Canvases/On the trail.canvas',
    JSON.stringify(
      {
        nodes: [
          node('route', 0, 130, { file: 'docs/Specs/Routes.md', type: 'file' }),
          node('offline', 354, 0, { file: 'docs/Plans/Offline.md', type: 'file' }),
          node('journal', 354, 260, { file: 'docs/Plans/Journal.md', type: 'file' }),
          node('field', 708, 0, {
            text: 'Switch to airplane mode. Can we still follow the route?',
            type: 'text',
          }),
          node('sync', 708, 260, { file: 'docs/Specs/Sync.md', type: 'file' }),
          node('finish', 1062, 130, { file: 'docs/Plans/Export.md', type: 'file' }),
        ],
        edges: edges.map(([fromNode, toNode], i) => ({
          id: 'e' + i,
          fromNode,
          toNode,
          fromSide: 'right',
          toSide: 'left',
        })),
      },
      null,
      2,
    ),
  )
  await page.reload()
  await page.locator('nav a[href^="#canvas/"]').first().waitFor()
  await page.getByText('Offline trail maps', { exact: true }).waitFor()
  await page.locator('.card').last().waitFor()
  await page.mouse.move(0, 0)
  await page.evaluate(() => document.fonts.ready)
  await shot('board')
  await page.keyboard.press('n')
  await page
    .getByLabel('Note', { exact: true })
    .fill('Warn before a map expires\nLet me refresh a saved map while I still have Wi-Fi.')
  await shot('capture')
  await page.keyboard.press('Control+Enter')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await open('inbox', '.idea')
  const savedIdea = page.getByRole('link', { name: 'Warn before a map expires', exact: true })
  await savedIdea.waitFor()
  await page.emulateMedia({ colorScheme: 'light' })
  await page.locator('.toast').waitFor({ state: 'hidden' })
  await shot('inbox')
  await savedIdea.click()
  await page.getByRole('button', { name: 'Source', exact: true }).waitFor()
  await page.mouse.move(0, 0)
  await page.getByRole('button', { name: 'Copy reference', exact: true }).waitFor()
  await shot('reference')
  await page.locator('nav a[href^="#canvas/"]').first().click()
  await page.getByRole('button', { name: 'Fit canvas' }).click()
  await page.mouse.move(0, 0)
  await shot('canvas')
  const offline = 'docs/Plans/Offline.md'
  write(offline, files[offline].replace('[ ] Save tiles locally', '[x] Save tiles locally'))
  const idea = app.snapshot().notes.find((n) => n.ref === '.soloslate/Inbox/Warn before a map expires.md')
  app.note({ ...idea.data, status: 'planned', plan: offline }, idea.key, idea.rev)
  if (app.snapshot().warnings.length) throw Error('Invalid example workspace')
  archive('trailbook-complete')
} finally {
  await browser?.close()
  await server?.close()
  fs.rmSync(scratch, { recursive: true, force: true })
}
