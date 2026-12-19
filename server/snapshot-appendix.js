const css = `
.attachment-link,.attachment > a {color:#4438b7;text-decoration:underline;text-underline-offset:3px}
.map a[href^="#attachment-"] .block {text-decoration:underline;text-underline-offset:3px}
.attachment {border-top:1px solid #ccd0df;padding-top:1rem;margin:2rem auto;max-width:80ch;overflow-wrap:anywhere}
.attachment h2 {break-after:avoid}
.attachment > a {display:inline-block;padding:10px 0}
@media print {
  .attachment {break-before:page;margin:0 auto;padding:0;border:0}
  .attachment > a {display:none}
}
`

// Each document's fragment is sanitized and its internal headings are scoped by documentView.
export function appendDocuments(view, documents) {
  if (!documents.length) return view
  const sections = documents.map(({ title, html }, index) => {
    const safeTitle = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    const number = index + 1
    return `<section class="attachment" id="attachment-${number}" tabindex="-1">
    <a href="#overview">↑ Back to overview</a>
    <h2>${number}. ${safeTitle}</h2>${html}</section>`
  })
  return {
    ...view,
    html: `<div id="overview" tabindex="-1">${view.html}</div>` + sections.join(''),
    css: view.css + documents[0].css + css,
  }
}
