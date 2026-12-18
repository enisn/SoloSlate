// Smoke test the generated static site at a non-root path, as on GitHub Pages.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'

const server = createServer((req, res) => {
  const name = req.url.slice('/SoloSlate/'.length)
  if (!req.url.startsWith('/SoloSlate/') || name.includes('..')) return res.writeHead(404).end()
  const path = 'dist-site/' + (name === '' || name.endsWith('/') ? name + 'index.html' : name)
  const type = {
    css: 'text/css',
    js: 'text/javascript',
    html: 'text/html; charset=utf-8',
    png: 'image/png',
    woff2: 'font/woff2',
    svg: 'image/svg+xml',
    zip: 'application/zip',
  }
  try {
    const body = readFileSync(path)
    res.writeHead(200, { 'Content-Type': type[path.split('.').at(-1)] ?? 'text/plain' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:' + server.address().port + '/SoloSlate/'
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const errors = []
  for (const lang of ['en', 'tr']) {
    const url = lang === 'en' ? base : base + 'tr/'
    const page = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
    page.setDefaultTimeout(4000)
    page.on('response', (r) => {
      if (!r.ok()) errors.push(r.url())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    await page.goto(url)
    await page.evaluate(() => document.fonts.ready)
    for (const width of [1440, 900, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + lang + width,
      )
      if (process.env.SITE_SHOTS && [1440, 390].includes(width))
        await page.screenshot({ path: process.env.SITE_SHOTS + '/' + lang + width + '.png' })
    }
    await page.locator('.command button').click()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'npx soloslate')
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }))
    await page.locator('.command button').click()
    assert.equal(await page.evaluate(() => String(window.getSelection())), 'npx soloslate')
    for (const [i, key] of ['board', 'documents', 'inbox', 'canvas'].entries()) {
      await page.locator('.choices button').nth(i).press('Space')
      assert.equal(await page.locator('.preview img').evaluate((img) => img.src), base + key + '.png')
      await page.locator('.preview img').evaluate((img) => img.decode())
    }
    await page.locator('.hero .action').click()
    assert.equal(page.url(), url + '#tutorial')
    for (const link of await page.locator('[download]').all()) {
      const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
      assert.equal(await download.failure(), null)
    }
    await page.locator('summary').first().press('Enter')
    assert.equal(await page.locator('details[open]').count(), 1)
    await page.locator('footer .language').click()
    assert.equal(page.url(), (lang === 'en' ? base + 'tr/' : base) + '#tutorial')
    await page.close()
    const plain = await browser.newPage({ javaScriptEnabled: false })
    await plain.goto(url)
    assert.equal(await plain.locator('article').count(), 6)
    assert.equal(await plain.locator('.choices a').count(), 4)
    for (const href of await plain
      .locator('a[href], img[src]')
      .evaluateAll((nodes) => nodes.map((node) => node.href || node.src))) {
      if (href.startsWith(base)) assert.equal((await fetch(href)).status, 200, href)
    }
    await plain.close()
  }
  assert.deepEqual(errors, [])
  console.log('Site checks passed in English and Turkish')
} finally {
  await browser?.close()
  server.close()
}
