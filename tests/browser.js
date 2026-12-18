import { chromium } from 'playwright-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { serve } from '../server/http.js'
import { project } from '../server/project.js'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slate-browser-'))
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  fs.writeFileSync(path.join(root, file), text)
}
write('README.md', '# Field notebook\n\n[[Docs/Plans/Search.md|Read plan]]')
write(
  'Docs/Plans/Search.md',
  '# Search across field notes\n\n- [x] Check existing tools\n- [ ] Decide index format',
)
write('.planning/ROADMAP.md', '# Project roadmap\n\n## Spring\n\n- [ ] Ship v1')
write('.agents/AGENTS.md', '# Contribution guide')
write('.ai/review.md', '# Review findings')
write(
  'preview.html',
  '<h1>Preview rendered</h1><script>window.bad=true</script><img onerror="window.bad=true" src="bad">',
)
const app = project(root)
const server = await serve(app)
let browser, page
const shots = process.env.SCREENSHOTS
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true })
  page = await browser.newPage({ viewport: { width: 1360, height: 830 } })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const input = (name) => page.getByLabel(name, { exact: true })
  const click = (name) => button(name).first().click()
  const shot = async (name) => {
    if (shots) await page.screenshot({ path: path.join(shots, name + '.png') })
  }
  await page.goto(server.url)
  await page.getByText('Field notebook', { exact: true }).waitFor()
  await shot('library')
  await page.getByText('Field notebook', { exact: true }).click()
  await page.getByText('Read plan').click()
  await page.locator('article h1').getByText('Search across field notes').waitFor()
  await page.goto(server.url + '/#doc/preview.html')
  await page.getByText('Preview rendered').waitFor()
  assert.equal(await page.evaluate(() => window.bad), undefined)
  await click('Build from docs')
  await page.locator('.lane').first().waitFor()
  await page.locator('.card').filter({ hasText: 'Search across' }).dragTo(page.locator('.lane').nth(2))
  await page.locator('.lane').nth(2).getByText('Search across field notes').waitFor()
  await click('New card in Plans')
  await input('Title').fill('Review priorities')
  await page.locator('dialog').getByRole('button', { name: 'Add card', exact: true }).click()
  await page.getByText('Review priorities', { exact: true }).waitFor()
  await shot('board')
  await click('New board')
  await input('Board name').fill('Research')
  await click('Create board')
  await page.locator('h1').getByText('Research').waitFor()
  await click('New card in Backlog')
  await click('Link document')
  await input('Document').selectOption('README.md')
  await page.locator('dialog').getByRole('button', { name: 'Add card', exact: true }).click()
  await page.locator('article').getByText('Field notebook').waitFor()
  await click('Edit card')
  await input('Column').selectOption('1')
  await click('Save changes')
  await page.locator('.lane').nth(1).getByText('Field notebook').waitFor()
  write('README.md', '# Updated externally')
  await page.locator('.lane').nth(1).getByText('Updated externally').waitFor()
  console.log(
    'Browser: discovery, links, sanitized HTML, boards, drag, keyboard alternative, live edits passed',
  )
  await click('Quick note')
  await input('Title').fill('Kış fikri')
  await input('Details').fill('Review the ice conditions')
  await click('Save to inbox')
  await page.locator('a[href="#inbox"]').click()
  await click('Plan idea')
  await click('Save changes')
  await page.locator('.markdown').getByText('Kış fikri').waitFor()
  assert.equal(app.snapshot().notes[0].data.status, 'planned')
  assert.equal(app.snapshot().docs.filter((d) => d.title === 'Kış fikri').length, 1)
  await click('New canvas')
  await input('Canvas name').fill('Field map')
  await page.locator('dialog').getByRole('button', { name: 'Create canvas' }).click()
  await click('Add text')
  await input('Text').fill('New idea')
  await click('Add node')
  const node = page.locator('.node').first()
  const bounds = await node.boundingBox()
  await page.mouse.move(bounds.x + 25, bounds.y + 20)
  await page.mouse.down()
  await page.mouse.move(bounds.x - 230, bounds.y - 80, { steps: 7 })
  await page.mouse.up()
  await page.waitForFunction(() => Number.parseFloat(document.querySelector('.node').style.left) < 300)
  await click('Add file')
  await input('Document').selectOption('README.md')
  await click('Add node')
  await button('Connect node').first().click()
  await button('Connect node').nth(1).click()
  await button('Remove connection').waitFor()
  await page.reload()
  await button('Remove connection').waitFor()
  await shot('diagram')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Toggle navigation')
  await page.locator('a[href="#docs"]').click()
  await page.locator('.docrow').first().waitFor()
  await shot('narrow')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.equal(app.snapshot().canvases[0].data.edges.length, 1)
  assert.deepEqual(errors, [])
  console.log('Browser: in-place planning, canvas drag, linking, persistence and mobile layout passed')
} finally {
  if (page && shots) await page.screenshot({ path: path.join(shots, 'last.png') }).catch(() => {})
  await browser?.close()
  await server.close()
  fs.rmSync(root, { recursive: true, force: true })
}
