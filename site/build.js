// This directory is the complete Pages artifact. Never copy the repo or the app bundle here.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  Copy,
  Check,
  Kanban,
  FileText,
  Inbox,
  Workflow,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Download,
  Languages,
  Maximize2,
  Plus,
  ChevronRight,
  Route,
} from 'lucide-react'
import { english, turkish } from './content.js'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const out = 'dist-site/'
const base = 'https://enisn.github.io/SoloSlate/'
const npm = 'https://www.npmjs.com/package/soloslate'
const views = [
  ['board', Kanban],
  ['documents', FileText],
  ['inbox', Inbox],
  ['canvas', Workflow],
]
const icon = (svg, size = 18) =>
  renderToStaticMarkup(createElement(svg, { size, 'aria-hidden': true, strokeWidth: 1.8 }))
const example = 'Warn before a map expires\nLet me refresh a saved map while I still have Wi-Fi.'

function render(lang, t) {
  const tr = lang === 'tr'
  const path = tr ? '../' : './'
  const other = tr ? 'en' : 'tr'
  const brand = `<a class="brand" href="#top"><img alt="" src="${path}slate.svg" width="35" height="35">SoloSlate</a>`
  const language = `<a class="language" lang="${other}" hreflang="${other}" href="${tr ? '../' : './tr/'}">${icon(Languages)}${t.language}</a>`
  const shot = (key, hero = false) => `<a class="shot" href="${path}${key}.png">
    <img src="${path}${key}.png" alt="${t.alt[key]}" width="1460" height="750" ${hero ? 'fetchpriority="high"' : 'loading="lazy"'}>
    <span class="expand">${icon(Maximize2, 16)}<span class="sr">${t.zoom}</span></span></a>`
  const linkNpm = `<a href="${npm}">${t.npm}${icon(ArrowUpRight, 16)}</a>`
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${t.title}</title>
  <meta name="description" content="${t.description}">
  <meta name="theme-color" content="#0c0d13">
  <link rel="canonical" href="${base}${tr ? 'tr/' : ''}">
  <link rel="alternate" hreflang="en" href="${base}">
  <link rel="alternate" hreflang="tr" href="${base}tr/">
  <meta property="og:title" content="${t.title}">
  <meta property="og:description" content="${t.description}">
  <meta property="og:image" content="${base}board.png">
  <meta property="og:image:alt" content="${t.alt.board}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="${path}slate.svg">
  <link rel="preload" href="${path}latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${path}style.css">
  <script src="${path}main.js" defer></script>
</head>
<body id="top">
<a class="skip" href="#tutorial">${t.skip}</a>
<header class="wrap">
  ${brand}
  <nav>
    <a href="#tutorial">${t.tutorial}</a>
    <a href="#faq">${t.questions}</a>
    ${linkNpm}
    ${language}
  </nav>
</header>
<main>
  <div class="hero wrap">
    <h1>${t.heading}</h1>
    <p>${t.description}</p>
    <div class="actions">
      <div class="command">
        ${icon(ChevronRight, 20)}<code>npx soloslate</code>
        <button hidden title="${t.copy}" aria-label="${t.copy}" data-success="${t.success}" data-failure="${t.failure}">${icon(Copy)}${icon(Check)}</button>
      </div>
      <a class="action" href="#tutorial">${t.start}${icon(ArrowDown)}</a>
    </div>
    <div class="hint"><span>${t.quick} · ${t.requires}</span><span role="status"></span></div>
  </div>
  <div class="preview wrap">
    <div class="choices" role="group" aria-label="${t.preview}">
      ${views.map(([key, svg], i) => `<a href="${path}${key}.png" data-alt="${t.alt[key]}">${icon(svg)}${t.views[i]}</a>`).join('')}
    </div>
    ${shot('board', true)}
  </div>
  <section id="tutorial" class="wrap">
    <div class="intro">
      <div class="label">${icon(Route)}${t.guide}</div>
      <h2>${t.walk}</h2>
      <p>${t.intro}</p>
      <div class="actions">
        <a class="action" href="${path}trailbook.zip" download>${icon(Download)}${t.starter}</a>
        <a class="action secondary" href="${path}trailbook-complete.zip" download>${icon(Download)}${t.finished}</a>
      </div>
    </div>
    ${t.steps
      .map(
        ([key, title, body, tip], i) => `
    <article id="${key}">
      <div>
        <span class="label">${t.step} 0${i + 1}</span>
        <h3>${title}</h3>
        <p>${body}</p>
        ${key === 'capture' ? `<pre lang="en">${example}</pre>` : key === 'reference' ? `<blockquote>${t.example}</blockquote>` : ''}
        <p>${tip}</p>
      </div>
      ${shot(key)}
    </article>`,
      )
      .join('')}
  </section>
  <section id="faq" class="wrap">
    <div><span class="label">${t.questions}</span><h2>${t.faq}</h2></div>
    <div>${t.answers.map(([title, body]) => `<details><summary>${title}${icon(Plus, 20)}</summary><p>${body}</p></details>`).join('')}</div>
  </section>
</main>
<footer class="wrap">
  ${brand}
  <a href="${path}licenses.txt">MIT · ${tr ? 'Lisanslar' : 'Licenses'}</a>
  ${linkNpm}
  ${language}
  <a href="#top">${t.top}${icon(ArrowUp)}</a>
</footer>
</body>
</html>\n`
}

fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out + 'tr', { recursive: true })
const copy = (file, name) => fs.copyFileSync(file, out + name)
const write = (file, data) => fs.writeFileSync(out + file, data)
write('.nojekyll', '')
write('index.html', render('en', english))
write('tr/index.html', render('tr', turkish))
for (const file of ['style.css', 'main.js', 'trailbook.zip', 'trailbook-complete.zip'])
  copy('site/' + file, file)
for (const [name] of english.steps) copy(`docs/screenshots/${name}.png`, name + '.png')
copy('src/slate.svg', 'slate.svg')
for (const subset of ['latin', 'latin-ext'])
  copy(`node_modules/@fontsource-variable/inter/files/inter-${subset}-wght-normal.woff2`, subset + '.woff2')
write(
  'licenses.txt',
  ['LICENSE', 'node_modules/@fontsource-variable/inter/LICENSE', 'node_modules/lucide-react/LICENSE']
    .map((file, i) => ['SoloSlate', 'Inter', 'Lucide'][i] + '\n\n' + fs.readFileSync(file, 'utf8'))
    .join('\n\n'),
)
