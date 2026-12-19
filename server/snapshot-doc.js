import fs from 'node:fs'
import path from 'node:path'
import { marked } from 'marked'
import sanitize from 'sanitize-html'
import { discover } from './discovery.js'
import { limit, locate, relative } from './files.js'

const css = `
.snapshot-doc {max-width: 80ch; margin: 2rem auto; line-height: 1.75; overflow-wrap: anywhere}
.snapshot-doc :is(h1,h2,h3,h4,h5,h6) {line-height: 1.35; break-after: avoid}
.snapshot-doc h2 {border-bottom: 1px solid #dfe2eb; padding-bottom: .3em; margin-top: 1.65em}
.snapshot-doc :is(code,pre) {background: #f2f2fa; border-radius: 5px; padding: .15em .3em}
.snapshot-doc pre {white-space: pre-wrap; padding: 1em}
.snapshot-doc pre code {padding: 0}
.snapshot-doc blockquote {border-left: 3px solid #aca6f3; padding-left: 1em; margin-inline: 0}
.snapshot-doc table {border-collapse: collapse}
.snapshot-doc :is(th,td) {border: 1px solid #dfe2eb; padding: .4em .7em}
.snapshot-doc th {background: #f9f9fe}
.snapshot-doc tr {break-inside: avoid}
.snapshot-doc img {max-width: 100%; height: auto}
.snapshot-doc a {color: #5142c3; text-decoration: underline; text-underline-offset: 3px}
.snapshot-doc li:has(>input:first-child) {list-style: none}
@media screen { .snapshot-doc table {display: block; overflow: auto} }
@media print {
  .snapshot-doc table {width: 100%; table-layout: fixed; font-size: 9pt}
  .snapshot-doc img {max-height: 80vh; object-fit: contain}
}`

function images(root, file, excluded) {
  let remaining = 8 * limit
  return (_, { src, alt = '' }) => {
    const fallback = {
      tagName: 'em',
      attribs: {},
      text: alt || 'Image unavailable',
    }
    try {
      const link = decodeURIComponent((src || '').split(/[?#]/)[0])
      if (/^\/|[\\:]/.test(link) || !/\.(png|jpe?g|gif|webp)$/i.test(link)) return fallback
      const ref = path.posix.join(path.posix.dirname(file), link)
      if (!relative(ref) || excluded(ref)) return fallback
      const name = locate(root, ref)
      const stat = fs.lstatSync(name)
      if (!stat.isFile() || stat.size > Math.min(limit, remaining)) return fallback
      const bytes = fs.readFileSync(name, {
        flag: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
      })
      remaining -= bytes.length
      const type = path.extname(ref).slice(1).toLowerCase().replace('jpg', 'jpeg')
      const data = 'data:image/' + type + ';base64,' + bytes.toString('base64')
      return { tagName: 'img', attribs: { alt, src: data } }
    } catch {
      return fallback
    }
  }
}

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function markdown(text, title) {
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
  // The shared snapshot header already displays the document title.
  const content = body.replace(/^\s*#[ \t]+(.+)(?=\r?\n|$)/, (line, heading) =>
    heading.trim() === title ? '' : line,
  )
  return marked.parse(content, {
    async: false,
    gfm: true,
    renderer: Object.assign(new marked.Renderer(), {
      heading(token) {
        const id = token.text
          .toLowerCase()
          .replace(/[^\p{L}\p{N}_ -]/gu, '')
          .replaceAll(' ', '-')
        return `<h${token.depth} id="${id}">${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`
      },
    }),
  })
}

export function documentView(root, doc, text, excluded = discover(root).excluded, namespace = 'doc') {
  const ids = new Set()
  const counts = new Map()
  function headingId(value) {
    const base = namespace + '-' + value
    let number = counts.get(base) || 0
    let id = base
    while (ids.has(id)) id = base + '-' + ++number
    counts.set(base, number)
    ids.add(id)
    return id
  }
  const file = doc.path
  const content = /\.txt$/i.test(file)
    ? '<pre>' + escape(text) + '</pre>'
    : /\.html?$/i.test(file)
      ? text
      : markdown(text, doc.title)
  const body = sanitize(content, {
    allowedTags: [...sanitize.defaults.allowedTags, 'del', 'img', 'input'],
    allowedAttributes: {
      a: ['href'],
      img: ['src', 'alt'],
      input: ['type', 'disabled', 'checked'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
      ...Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((tag) => [tag, ['id']])),
    },
    allowedSchemesByTag: { img: ['data'] },
    nonTextTags: ['head', 'style', 'script', 'textarea', 'iframe', 'object', 'svg', 'template'],
    transformTags: {
      img: images(root, file, excluded),
      input: (_, attrs) =>
        attrs.type === 'checkbox'
          ? { tagName: 'input', attribs: { ...attrs, disabled: 'disabled' } }
          : { tagName: 'span', attribs: {} },
      a: (_, { href }) =>
        href?.startsWith('#')
          ? { tagName: 'a', attribs: { href: '#' + namespace + '-' + href.slice(1) } }
          : { tagName: 'span', attribs: {} },
      '*': (tagName, attribs) => {
        if (attribs.id) attribs.id = headingId(attribs.id)
        return { tagName, attribs }
      },
    },
  })
  return {
    html:
      '<article class="snapshot-doc">' +
      (body.trim() || (text.trim() ? '' : '<em>Empty document</em>')) +
      '</article>',
    css,
  }
}
