import { check } from './files.js'

// Static captures use the script-free view, which leaves all details expanded.
async function png(tab) {
  const width = await tab.evaluate(() => {
    const count = document.querySelectorAll('.lane').length
    const map = document.querySelector('.map svg')
    if (count) return 128 + Math.min(count, 10) * 330
    if (map) return Math.max(1100, Math.min(map.viewBox.baseVal.width + 130, 4096))
    return 1080
  })
  await tab.setViewportSize({ width: Math.max(840, Math.ceil(width)), height: 1 })
  await tab.evaluate(() => {
    const style = document.createElement('style')
    style.textContent = `
    .view-tools,.ticket button {display:none}
    .lanes {display:grid;grid-template-columns:repeat(auto-fit,minmax(308px,1fr));overflow:visible;margin-top:20px}
    .lane {min-width:0}
    .map {height:auto;margin-top:20px}
    .map svg {height:auto;max-height:4096px}
    .snapshot-doc table {display:table;width:100%;table-layout:fixed}
  `
    document.head.append(style)
  })
  const size = await tab.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }))
  // Bound both bitmap dimensions and the memory needed by the uncompressed image.
  check(
    size.width <= 16384 && size.height <= 16384 && size.width * size.height <= 32_000_000,
    'This snapshot is too large for one PNG. Export HTML or PDF instead.',
    413,
  )
  return tab.screenshot({ fullPage: true, type: 'png', animations: 'disabled' })
}

export async function renderBinary(html, format) {
  const { chromium } = await import('playwright-core')
  let browser
  const custom = process.env.CHROMIUM_PATH
  const options = custom
    ? [{ executablePath: custom }]
    : [
        {},
        { channel: 'chrome' },
        { channel: 'msedge' },
        ...(process.platform === 'linux'
          ? [{ executablePath: '/usr/bin/chromium' }, { executablePath: '/usr/bin/chromium-browser' }]
          : []),
      ]
  for (const option of options) {
    browser = await chromium.launch(option).catch(() => null)
    if (browser) break
  }
  check(
    browser,
    format === 'pdf'
      ? 'PDF needs Chrome, Edge or Chromium. Set CHROMIUM_PATH to its executable or export HTML and print to PDF.'
      : 'PNG needs Chrome, Edge or Chromium. Set CHROMIUM_PATH to its executable or export HTML.',
    503,
  )
  try {
    const tab = await browser.newPage({ offline: true, javaScriptEnabled: false })
    if (format === 'pdf') await tab.emulateMedia({ media: 'print' })
    await tab.setContent(html)
    if (format === 'png') return await png(tab)
    return await tab.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true })
  } finally {
    await browser.close()
  }
}
