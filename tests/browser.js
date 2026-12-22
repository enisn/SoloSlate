import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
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
write('.gitignore', '/.soloslate/\n')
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
  async function downloadSnapshot(format, inspect, configure) {
    await click('Export snapshot')
    await input('Format').selectOption(format)
    if (configure) await configure()
    const pending = page.waitForEvent('download', { timeout: 30000 })
    const response = page.waitForResponse('**/api/export', { timeout: 30000 })
    await click('Download')
    const result = await response
    if (!result.ok()) throw Error(await result.text())
    const file = await pending
    assert.equal(path.extname(file.suggestedFilename()), '.' + format)
    await page.locator('dialog').waitFor({ state: 'hidden' })
    if (format === 'png') {
      const png = fs.readFileSync(await file.path())
      assert.equal(png.subarray(1, 4).toString(), 'PNG')
      return
    }
    if (format === 'pdf') {
      const pdf = fs.readFileSync(await file.path())
      assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
      return
    }
    const copy = await browser.newPage({ offline: true })
    copy.setDefaultTimeout(4500)
    copy.on('pageerror', (e) => errors.push(e))
    const output = (await file.path()) + '.html'
    await file.saveAs(output)
    await copy.goto(pathToFileURL(output).href)
    await inspect(copy)
    await copy.close()
  }
  const shot = async (name) => {
    if (shots) await page.screenshot({ path: path.join(shots, name + '.png') })
  }
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto(server.url)
  const themed = (theme) =>
    page.waitForFunction((expected) => document.documentElement.dataset.theme === expected, theme)
  async function verifyNavigation(dark) {
    const active = page.locator('nav a.selected')
    const target = page.locator('nav a[href="#docs/Roadmaps"]')
    const color = (locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor)
    const selectedColor = await color(active)
    await active.hover()
    assert.equal(await color(active), selectedColor)
    await page.keyboard.press('Tab')
    await active.focus()
    await target.hover()
    assert.notEqual(await color(target), selectedColor)
    const info = await target.evaluate((el) => {
      const luminance = (value) => {
        const rgb = value
          .match(/\d+/g)
          .slice(0, 3)
          .map((v) => Number(v) / 255)
          .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
      }
      const bg = luminance(getComputedStyle(el).backgroundColor)
      const fg = luminance(getComputedStyle(el).color)
      return { dark: bg < fg, ratio: (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05) }
    })
    assert.equal(info.dark, dark)
    assert(info.ratio >= 4.5)
    assert(await active.evaluate((el) => getComputedStyle(el).outlineStyle === 'solid'))
    console.log('Navigation hover and focus', dark ? 'dark' : 'light', info.ratio.toFixed(1))
    await shot(dark ? 'dark-hover' : 'light-hover')
  }
  await themed('light')
  await verifyNavigation(false)
  assert.equal(await input('Theme').inputValue(), 'system')
  await page.emulateMedia({ colorScheme: 'dark' })
  await themed('dark')
  await verifyNavigation(true)
  await input('Theme').selectOption('light')
  await themed('light')
  await page.reload()
  await themed('light')
  assert.equal(await input('Theme').inputValue(), 'light')
  await input('Theme').selectOption('system')
  await themed('dark')
  console.log('Browser: system theme, live OS change, explicit override, reload and reset passed')
  await page.getByText('Field notebook', { exact: true }).waitFor()
  await shot('library')
  await click('Agent handoff')
  await page.locator('dialog').getByRole('combobox').selectOption('discover')
  await click('Copy prompt')
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /soloslate-docs/)
  await verifyPromptActions()
  await page.keyboard.press('Escape')
  await page.getByText('Field notebook', { exact: true }).click()
  await page.getByText('Read plan').click()
  await page.locator('article h1').getByText('Search across field notes').waitFor()
  const planUrl = page.url()
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' })
  const plans = crumbs.getByRole('link', { name: 'Plans', exact: true })
  assert.equal(await crumbs.locator('[aria-current="page"]').innerText(), 'Search.md')
  assert.equal(await page.locator('.reader .filepath').innerText(), 'Docs/Plans/Search.md')
  await button('Copy path').press('Enter')
  await page.getByText('Path copied', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Docs/Plans/Search.md')
  await shot('plan')
  await click('Back')
  await page.getByText('Read plan').waitFor()
  await page.goForward()
  await plans.waitFor()
  await page.reload()
  await button('Back').press('Enter')
  await page.getByText('Read plan').waitFor()
  await page.goForward()
  await plans.waitFor()
  await downloadSnapshot('pdf')
  const direct = await browser.newPage()
  direct.setDefaultTimeout(4500)
  await direct.goto('data:text/html,Another site')
  await direct.goto(planUrl)
  await direct.getByRole('button', { name: 'Back', exact: true }).click()
  await direct.waitForURL('**/#docs/Plans')
  await direct.close()
  await plans.click()
  await input('Search documents').fill('Search across')
  const result = page.locator('.doc-name a').filter({ hasText: 'Search across field notes' })
  await result.click()
  await click('Back')
  await result.and(page.locator(':focus')).waitFor()
  assert.equal(await input('Search documents').inputValue(), 'Search across')
  await input('Search documents').clear()
  await page.goto(server.url + '/#doc/preview.html')
  await page.getByText('Preview rendered').waitFor()
  assert.equal(await page.evaluate(() => window.bad), undefined)
  const preview = page.frameLocator('dialog iframe')
  await click('Export snapshot')
  await preview.getByText('Preview rendered').waitFor()
  write('preview.html', '<p>Updated while reviewing</p>')
  await click('Download')
  await page.getByRole('alert').filter({ hasText: 'Content changed' }).waitFor()
  await click('Refresh preview')
  await preview.getByText('Updated while reviewing').waitFor()
  await click('Cancel')
  await click('Build from docs')
  await page.locator('.lane').first().waitFor()
  await page.locator('.card').filter({ hasText: 'Search across' }).dragTo(page.locator('.lane').nth(2))
  await page.locator('.lane').nth(2).getByText('Search across field notes').waitFor()
  await click('New card in Plans')
  await input('Title').fill('Review priorities')
  await page.locator('dialog').getByRole('button', { name: 'Add card', exact: true }).click()
  await page.getByText('Review priorities', { exact: true }).waitFor()
  const copied = async (card) => {
    await card.getByRole('button', { name: 'Copy reference' }).click()
    const ref = await page.evaluate(() => navigator.clipboard.readText())
    const [location] = ref.split('\n')
    const [file, line] = location.split(':')
    assert.equal(file, '.soloslate/Boards/project.md')
    return { ref, source: fs.readFileSync(path.join(root, file), 'utf8').split('\n')[Number(line) - 1] }
  }
  const plain = await copied(page.locator('.card').filter({ hasText: 'Review priorities' }))
  assert.equal(plain.source, '- [ ] Review priorities')
  assert.match(plain.ref, /Plans → Review priorities/)
  const linked = await copied(page.locator('.card').filter({ hasText: 'Search across' }))
  assert.equal(linked.source, '- [ ] [[Docs/Plans/Search.md]]')
  assert(linked.ref.endsWith('Docs/Plans/Search.md'))
  await shot('board')
  const plainCard = page.locator('.card').filter({ hasText: 'Review priorities' })
  const linkedCard = page.locator('.card').filter({ hasText: 'Search across' })
  async function verifyReferenceActions(item, reference, split = false) {
    const viewport = page.viewportSize()
    const trigger = item.getByRole('button', { name: 'Open in app' })
    const actions = item.locator('.reference-actions')
    await trigger.press('Enter')
    await actions.waitFor()
    for (const [app, url] of [
      ['Codex', 'codex://new'],
      ['Claude', 'claude://claude.ai/new'],
      ['Antigravity', 'antigravity://open'],
    ]) {
      const link = actions.getByRole('link', { name: 'Open in ' + app })
      const target = new URL(await link.getAttribute('href'))
      assert.equal(target.protocol + '//' + target.host + target.pathname, url)
      assert.equal(target.searchParams.get(app === 'Claude' ? 'q' : 'prompt'), reference)
      if (app === 'Codex') assert.equal(target.searchParams.get('path'), root)
    }
    await page.keyboard.press('Tab')
    assert(await actions.getByText('Open in Codex').evaluate((el) => el === document.activeElement))
    await page.keyboard.press('Escape')
    await actions.waitFor({ state: 'hidden' })
    assert(await trigger.evaluate((el) => el === document.activeElement))
    await page.setViewportSize({ width: 375, height: 680 })
    await trigger.click()
    const box = await actions.boundingBox()
    assert(box.x >= 0 && box.x + box.width <= 375 && box.y >= 0 && box.y + box.height <= 680)
    if (split) await page.keyboard.press('Escape')
    else await actions.getByText('Copy reference').click()
    await actions.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), reference)
    await page.setViewportSize(viewport)
  }
  async function verifyPromptActions() {
    const prompt = await page.evaluate(() => navigator.clipboard.readText())
    await verifyReferenceActions(page.locator('dialog .handoff'), prompt, true)
    assert(await page.locator('dialog').isVisible())
  }
  await verifyReferenceActions(linkedCard, linked.ref)
  const editCard = (card) => card.getByRole('button', { name: 'Edit card' }).click()
  await editCard(plainCard)
  await input('Labels').fill('123')
  await click('Save changes')
  await page.getByRole('alert').filter({ hasText: 'digits' }).waitFor()
  await input('Labels').fill('bug, #priority/high size/m BUG')
  await shot('label-editor')
  await click('Save changes')
  await plainCard.getByText('#priority/high').waitFor()
  assert.equal((await copied(plainCard)).source, '- [ ] Review priorities #bug #priority/high #size/m')
  await editCard(linkedCard)
  await input('Labels').fill('pri')
  await click('Add label #priority/high')
  await click('Add label #bug')
  await click('Remove label #bug')
  await click('Save changes')
  await linkedCard.getByText('#priority/high').waitFor()
  assert.equal((await copied(linkedCard)).source, '- [ ] [[Docs/Plans/Search.md]] #priority/high')
  await plainCard.getByText('#bug', { exact: true }).click()
  assert.equal(await page.locator('.card').count(), 1)
  await downloadSnapshot('html', async (copy) => {
    await copy.getByLabel('Search cards').fill('Review priorities')
    assert.equal(await copy.locator('.ticket:visible').count(), 1)
    await copy.getByLabel('Search cards').fill('')
    assert((await copy.locator('.ticket:visible').count()) > 2)
  })
  await downloadSnapshot(
    'html',
    async (copy) => {
      assert.equal(await copy.locator('.ticket').count(), 1)
      assert.equal(await copy.locator('.attachment').count(), 0)
    },
    async () => {
      await input('Docs/Plans/Search.md').check()
      await preview.locator('.attachment').getByText('Decide index format').waitFor()
      await input('Only cards with #bug').check()
      await input('Include card details').uncheck()
      await page.getByText('1 card · 0 linked documents included').waitFor()
      assert.equal(await input('Docs/Plans/Search.md').count(), 0)
      assert.equal(await page.locator('dialog iframe').getAttribute('sandbox'), '')
      await preview.locator('.ticket').getByText('Review priorities').waitFor()
    },
  )
  await downloadSnapshot('png')
  await input('Filter by label').selectOption('priority/high')
  assert.equal(await page.locator('.card').count(), 2)
  const boardUrl = page.url()
  const cardLink = linkedCard.getByRole('link', { name: 'Search across field notes' })
  await cardLink.press('Enter')
  await button('Back').press('Enter')
  await cardLink.and(page.locator(':focus')).waitFor()
  assert.equal(page.url(), boardUrl)
  assert.equal(await input('Filter by label').inputValue(), 'priority/high')
  await page.goForward()
  await page.setViewportSize({ width: 390, height: 844 })
  await plans.waitFor()
  await shot('plan-narrow')
  assert(await page.locator('.surface').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await plans.press('Enter')
  await page.waitForURL('**/#docs/Plans')
  await page.locator('.docrow').getByText('Search across field notes').waitFor()
  await page.goBack()
  await click('Back')
  await cardLink.and(page.locator(':focus')).waitFor()
  await page.setViewportSize({ width: 1360, height: 830 })
  console.log('Browser: Back, forward, card focus, category links, direct entry and path copy passed')
  await plainCard.dragTo(page.locator('.lane').nth(2))
  await page.locator('.lane').nth(2).getByText('Review priorities').waitFor()
  assert.equal((await copied(plainCard)).source, '- [ ] Review priorities #bug #priority/high #size/m')
  await input('Filter by label').selectOption('')
  await page.reload()
  await linkedCard.getByText('#priority/high').waitFor()
  assert((await page.locator('.card').count()) > 2)
  await shot('labels')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(
    '**/api/export-preview',
    (route) => route.fulfill({ status: 409, json: { error: 'Preview failed' } }),
    { times: 1 },
  )
  await click('Export snapshot')
  await page.getByRole('alert').filter({ hasText: 'Preview failed' }).waitFor()
  assert(await button('Download').isDisabled())
  await click('Refresh preview')
  await preview.locator('.ticket').first().waitFor()
  assert(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.keyboard.press('Escape')
  await button('Export snapshot').and(page.locator(':focus')).waitFor()
  await page.route(
    '**/api/export',
    (route) => route.fulfill({ status: 404, json: { error: 'Board missing' } }),
    { times: 1 },
  )
  await click('Export snapshot')
  await click('Download')
  await page.getByRole('alert').filter({ hasText: 'Board missing' }).waitFor()
  await click('Cancel')
  await editCard(plainCard)
  assert(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await shot('labels-narrow')
  await click('Cancel')
  await page.setViewportSize({ width: 1360, height: 830 })
  console.log(
    'Browser: card labels, validation, filtered drag, toolbar, suggestions, persistence and mobile layout passed',
  )
  await click('New board')
  await input('Board name').fill('Research')
  await click('Copy prompt')
  await verifyPromptActions()
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /soloslate-kanban.*Research.*\.soloslate\/Boards.*Backlog/,
  )
  assert.equal(app.snapshot().boards.length, 1)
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
  await page.keyboard.press('n')
  await input('Note').waitFor()
  assert.equal(await page.locator('dialog input').count(), 0)
  assert(await input('Note').evaluate((el) => el === document.activeElement))
  await input('Note').fill('Kış fikri')
  await input('Note').press('Enter')
  await page.keyboard.insertText('Review the ice conditions')
  await shot('capture')
  await input('Note').press('Control+Enter')
  await page.locator('dialog').waitFor({ state: 'hidden' })
  assert.equal(app.snapshot().notes[0].data.body, 'Kış fikri\nReview the ice conditions')
  await page.locator('a[href="#inbox"]').click()
  const notePath = app.snapshot().notes[0].ref
  assert.match(notePath, /^\.soloslate\/Inbox\/\d{4}-\d{2}-\d{2}-[a-f0-9]{8}\.md$/)
  assert.equal(app.snapshot().notes[0].data.titleSource, 'auto')
  async function copyNotePath() {
    const here = page.url()
    await page.evaluate(() => navigator.clipboard.writeText('previous clipboard'))
    await button('Copy reference').press('Enter')
    await page.getByText('Note reference copied', { exact: true }).waitFor()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), notePath)
    assert.equal(page.url(), here)
    assert.equal(await page.locator('dialog[open]').count(), 0)
  }
  await copyNotePath()
  await verifyReferenceActions(page.locator('.idea'), notePath)
  await shot('inbox-reference')
  await click('Agent prompt')
  await click('Copy prompt')
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /titleSource: auto/)
  await page.keyboard.press('Escape')
  await page.locator('nav a[href="#docs/Notes"]').click()
  await copyNotePath()
  await verifyReferenceActions(page.locator('.doc-name'), notePath)
  await page.getByText('Kış fikri', { exact: true }).click()
  await page.locator('.reader').waitFor()
  await copyNotePath()
  await verifyReferenceActions(page.locator('.reader .tools'), notePath, true)
  await shot('note-reference')
  await click('Agent prompt')
  await click('Copy prompt')
  await verifyPromptActions()
  const ideaPrompt = await page.evaluate(() => navigator.clipboard.readText())
  assert(ideaPrompt.includes(notePath) && ideaPrompt.includes('Use $soloslate'))
  assert.match(ideaPrompt, /titleSource: auto/)
  await page.keyboard.press('Escape')
  await click('Source')
  await copyNotePath()

  // When access is denied, offer the same path selected for manual copying.
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }),
  )
  await click('Copy reference')
  const manual = page.locator('dialog textarea')
  assert.equal(await manual.inputValue(), notePath)
  assert(
    await manual.evaluate(
      (el) => document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length,
    ),
  )
  await page.keyboard.press('Escape')
  await page.evaluate(() => delete navigator.clipboard)
  await page.locator('nav a[href="#inbox"]').click()
  await click('Plan idea')
  await click('Save changes')
  await page.locator('.markdown').getByText('Kış fikri').waitFor()
  assert.equal(app.snapshot().notes[0].data.status, 'planned')
  assert.equal(app.snapshot().docs.filter((d) => d.title === 'Kış fikri').length, 1)
  await copyNotePath()
  await page.setViewportSize({ width: 390, height: 844 })
  await copyNotePath()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await shot('note-narrow')
  await page.setViewportSize({ width: 1360, height: 830 })
  console.log('Browser: inbox, Notes list, note preview/source, promoted note, fallback and prompt passed')
  await click('New canvas')
  await shot('canvas-prompt')
  await click('Copy prompt')
  await verifyPromptActions()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /soloslate-canvas.*\[topic\]/)
  assert.equal(app.snapshot().canvases.length, 0)
  await input('Canvas name').fill('Field map')
  await click('Copy prompt')
  await verifyPromptActions()
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /soloslate-canvas.*Field map.*\.soloslate\/Canvases/,
  )
  await page.locator('dialog').getByRole('button', { name: 'Create canvas' }).click()
  await click('Add text')
  await input('Text').fill('New idea')
  const color = page.getByRole('combobox', { name: 'Color', exact: true })
  await color.press('ArrowDown')
  assert.equal(await color.inputValue(), '1')
  await click('Add node')
  const node = page.locator('.node').first()
  const bounds = await node.boundingBox()
  assert.equal(app.snapshot().canvases[0].data.nodes[0].color, '1')
  await page.mouse.move(bounds.x + 25, bounds.y + 20)
  await page.mouse.down()
  await page.mouse.move(bounds.x - 230, bounds.y - 80, { steps: 7 })
  await page.mouse.up()
  await page.waitForFunction(() => Number.parseFloat(document.querySelector('.node').style.left) < 300)
  await click('Add file')
  await input('Document').selectOption('README.md')
  await click('Add node')
  await button('Connect node').first().click()
  assert.equal(await node.evaluate((n) => getComputedStyle(n).outlineStyle), 'solid')
  await button('Connect node').nth(1).click()
  await button('Remove connection').waitFor()
  await page.reload()
  await button('Remove connection').waitFor()
  await shot('diagram')
  await downloadSnapshot(
    'html',
    async (copy) => {
      await copy
        .locator('.map-list')
        .getByText(/New idea/)
        .waitFor()
      await copy.getByRole('button', { name: /fit/i }).click()
      await copy.locator('.attachment').waitFor()
    },
    async () => {
      await input('README.md').check()
      await preview.locator('.attachment').waitFor()
    },
  )
  console.log('Browser: snapshot downloads, offline board and canvas, mobile cancellation and errors passed')
  await click('Agent prompt')
  await click('Copy prompt')
  await verifyPromptActions()
  assert(
    (await page.evaluate(() => navigator.clipboard.readText())).includes(
      '.soloslate/Canvases/Field map.canvas',
    ),
  )
  await page.keyboard.press('Escape')
  // Simulate an agent saving via temporary files and a rename, without a browser reload or API mutation.
  const replace = (file, text) => {
    write(file + '.tmp', text)
    fs.renameSync(path.join(root, file + '.tmp'), path.join(root, file))
  }
  const canvas = app.snapshot().canvases[0]
  const savedNodes = () => JSON.parse(fs.readFileSync(path.join(root, canvas.ref), 'utf8')).nodes
  const fileNode = page.locator('.node.file')
  const border = (target) => target.evaluate((el) => getComputedStyle(el).borderTopColor)
  assert.equal(await border(fileNode), 'rgb(140, 122, 255)')
  const group = {
    id: 'g', type: 'group', label: 'Region', color: '4', extra: 1,
    x: 0, y: 0, width: 2200, height: 900,
  }
  const card = { width: 260, height: 150, y: 200 }
  const invalid = '#123456;display:none'
  const nodes = [
    group,
    { ...canvas.data.nodes[0], ...card, x: 100 },
    { ...canvas.data.nodes[1], ...card, x: 500, color: '#AbC123' },
    { ...card, x: 900, type: 'link', url: 'https://example.org', id: 'link', color: '5' },
    { ...card, x: 1300, type: 'text', text: 'Unknown', id: 'unknown', color: invalid },
  ]
  const edges = ['2', '#123456', invalid].map((value, i) => ({
    id: 'edge' + i,
    fromNode: nodes[i + 1].id,
    toNode: nodes[i + 2].id,
    color: value,
  }))
  replace(canvas.ref, JSON.stringify({ nodes, edges }))
  const region = page.locator('.node.group')
  await region.waitFor()
  await click('Fit canvas')
  const idea = page.locator('.node.text').first()
  const unknown = page.locator('.node.text').last()
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme })
    await themed(colorScheme)
    assert.equal(await border(idea), 'rgb(210, 85, 85)')
    assert.equal(await border(fileNode), 'rgb(171, 193, 35)')
    assert.equal(await border(region), 'rgb(40, 150, 100)')
    assert.equal(await border(page.locator('.node.link')), 'rgb(42, 153, 170)')
    assert.equal(await border(unknown), colorScheme === 'dark' ? 'rgb(57, 63, 80)' : 'rgb(226, 229, 238)')
    assert(!(await unknown.getAttribute('style')).includes('#123456'))
    const wires = await page.locator('.wires > path').evaluateAll((paths) =>
      paths.map((p) => {
        const marker = document.querySelector(p.getAttribute('marker-end').slice(4, -1))
        return [getComputedStyle(p).stroke, getComputedStyle(marker.querySelector('path')).fill]
      }),
    )
    assert.deepEqual(wires, ['rgb(214, 127, 50)', 'rgb(18, 52, 86)', 'rgb(129, 118, 219)'].map((c) => [c, c]))
    const paints = await page.locator('.node').evaluateAll((items) => {
      const ctx = document.createElement('canvas').getContext('2d')
      const luminance = (color) => {
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (n) => {
          const c = n / 255
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      return items.map((item) => {
        const style = getComputedStyle(item)
        luminance(getComputedStyle(document.querySelector('.viewport')).backgroundColor)
        const bg = luminance(style.backgroundColor)
        const ratios = [item, ...item.querySelectorAll('a, .filepath')].map((el) => {
          const fg = luminance(getComputedStyle(el).color)
          return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05)
        })
        return { bg, ratios, width: parseFloat(style.borderTopWidth) }
      })
    })
    for (const paint of paints.slice(0, -1)) {
      assert.notEqual(paint.bg, paints.at(-1).bg)
      assert(paint.width >= 3)
      assert(paint.ratios.every((ratio) => ratio >= 4.5))
    }
    await shot('canvas-colors-' + colorScheme)
  }
  const editNode = (target) => target.getByRole('button', { name: 'Edit node' }).click()
  async function saveNode() {
    await click('Save changes')
    await page.locator('dialog').waitFor({ state: 'hidden' })
  }
  await editNode(fileNode)
  assert.equal(await input('Hex color').inputValue(), '#AbC123')
  await saveNode()
  assert.equal(savedNodes()[2].color, '#AbC123')
  await editNode(unknown)
  // The label's text includes the textarea's current text, so an exact label match only works on an empty one.
  await page.locator('dialog textarea').fill('Still unknown')
  await saveNode()
  assert.equal(savedNodes()[4].color, invalid)
  await editNode(region)
  await color.selectOption({ label: 'Custom hex' })
  await input('Hex color').fill('#abc')
  assert.equal(await input('Hex color').evaluate((el) => el.validity.patternMismatch), true)
  await input('Hex color').fill('#123456')
  await saveNode()
  assert.deepEqual(savedNodes()[0], { ...group, color: '#123456' })
  assert.equal(await border(region), 'rgb(18, 52, 86)')
  await editNode(fileNode)
  await color.selectOption({ label: 'Purple' })
  await saveNode()
  assert.equal(await border(fileNode), 'rgb(153, 83, 204)')
  await editNode(idea)
  await color.selectOption({ label: 'Custom hex' })
  await input('Hex color').fill('#ffffff')
  await saveNode()
  assert.equal(await border(idea), 'rgb(255, 255, 255)')
  await editNode(idea)
  await color.selectOption({ label: 'None' })
  await saveNode()
  assert(!Object.hasOwn(savedNodes()[1], 'color'))
  console.log('Browser: canvas colors, contrast, arrowheads and color edits passed')
  const original = canvas.data.nodes[0]
  original.text = 'Edited by agent'
  original.x += 20
  canvas.data.edges = []
  replace(canvas.ref, JSON.stringify(canvas.data))
  await page.getByText('Edited by agent').waitFor()
  assert.equal(await node.evaluate((n) => n.style.left), original.x + 'px')
  assert.equal(await button('Remove connection').count(), 0)
  const active = app.snapshot().boards.find((b) => b.key === 'project')
  await page.getByText('Project board', { exact: true }).click()
  const originalBoard = fs.readFileSync(path.join(root, active.ref), 'utf8')
  replace(active.ref, originalBoard.replace('Review priorities #bug', 'Updated by agent #feature'))
  await page.getByText('Updated by agent', { exact: true }).waitFor()
  await page.locator('.card').getByText('#feature', { exact: true }).waitFor()
  const note = app.snapshot().notes[0]
  await page.locator('a[href="#inbox"]').click()
  write(
    note.ref,
    fs.readFileSync(path.join(root, note.ref), 'utf8').replace('status: planned', 'status: pending'),
  )
  await page.getByText('Kış fikri', { exact: true }).waitFor()
  await click('Edit idea')
  await input('Details').fill('My unsaved draft')
  write(
    note.ref,
    fs
      .readFileSync(path.join(root, note.ref), 'utf8')
      .replace('Review the ice conditions', 'New external details'),
  )
  await page.locator('.idea').getByText('New external details').waitFor()
  await click('Save changes')
  await page.getByRole('alert').waitFor()
  assert.equal(await input('Details').inputValue(), 'My unsaved draft')
  await click('Cancel')
  await click('Edit idea')
  await input('Title').fill('Buz koşullarını incele')
  await click('Save changes')
  await page.getByRole('link', { name: 'Buz koşullarını incele', exact: true }).waitFor()
  assert.equal(app.snapshot().notes[0].ref, notePath)
  assert.equal(app.snapshot().notes[0].data.titleSource, undefined)
  await page.locator('nav a[href="#docs"]').click()
  const draft = '.ai/plans/2026/Arama deneyimi/çok-uzun-bir-dosya-adı-ile-taslak-plan-01.md'
  write(draft, '# Agent draft')
  await page.getByText('Agent draft', { exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await plans.waitFor()
  assert.equal(await crumbs.locator('[aria-current="page"]').innerText(), path.basename(draft))
  assert(await page.locator('.reader .filepath').evaluate((el) => el.scrollWidth <= el.clientWidth))
  assert(await page.locator('.topbar').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await click('Copy path')
  await page.getByText('Path copied', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), draft)
  await shot('long-path')
  replace(draft, '# Agent draft\n\nLive document body')
  await page.getByText('Live document body').waitFor()
  fs.unlinkSync(path.join(root, draft))
  await page.getByText('Document missing or excluded').waitFor()
  await click('Back')
  await page.locator('.docrow').first().waitFor()
  console.log(
    'Browser: both card references, single-field capture, live canvas, board, inbox, conflict preservation, create, update and delete passed',
  )
  await click('Toggle navigation')
  await page.locator('nav a[href="#docs"]').click()
  await page.locator('.docrow').first().waitFor()
  await shot('narrow')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.equal(app.snapshot().canvases[0].data.edges.length, 0)
  assert.deepEqual(errors, [])
  console.log('Browser: in-place planning, canvas drag, linking, persistence and mobile layout passed')
} finally {
  if (page && shots) await page.screenshot({ path: path.join(shots, 'last.png') }).catch(() => {})
  await browser?.close()
  await server.close()
  fs.rmSync(root, { recursive: true, force: true })
}
