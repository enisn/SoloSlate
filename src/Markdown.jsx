import React, { useLayoutEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import { Bold, Italic, ListChecks, Code, Eye, SquarePen } from 'lucide-react'
import { href, useProject } from './common'

// Convert wiki links at the Markdown text-node level, leaving inline and fenced code alone.
function wiki() {
  function walk(node) {
    if (!node.children || node.type === 'link') return
    node.children = node.children.flatMap((child) => {
      if (child.type !== 'text') {
        walk(child)
        return [child]
      }
      const parts = []
      let at = 0
      for (const m of child.value.matchAll(/\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g)) {
        parts.push(
          { type: 'text', value: child.value.slice(at, m.index) },
          {
            type: 'link',
            url: './' + encodeURIComponent(m[1].split('#')[0]),
            title: 'wikilink',
            children: [{ type: 'text', value: m[2] || m[1] }],
          },
        )
        at = m.index + m[0].length
      }
      return parts.concat({ type: 'text', value: child.value.slice(at) })
    })
  }
  return walk
}
function resolve(file, url, docs, localWiki) {
  try {
    const target = decodeURIComponent(url.split('#')[0])
    const sibling = decodeURIComponent(
      new URL(target, 'http://local/' + file.split('/').map(encodeURIComponent).join('/')).pathname,
    ).slice(1)
    const root = target.replace(/^\.?\//, '')
    const candidates = localWiki ? [root, sibling] : [sibling, root]
    for (const s of candidates)
      for (const ext of ['', '.md']) if (docs.some((d) => d.path === s + ext)) return s + ext
    const matches = docs.filter((d) => d.path.endsWith('/' + root + '.md') || d.path.endsWith('/' + root))
    if (matches.length === 1) return matches[0].path
  } catch {}
}

export function MarkdownBody({ text, file, preview = false }) {
  const { state } = useProject()
  const link = ({ href: url = '', children, title }) => {
    if (preview) return <span title={url}>{children}</span>
    if (/^https?:\/\//i.test(url))
      return (
        <a href={url} rel="noopener noreferrer" target="_blank">
          {children}
        </a>
      )
    const ref = resolve(file, url, state.docs, title === 'wikilink')
    return ref ? <a href={href('doc', ref)}>{children}</a> : <span title={url}>{children}</span>
  }
  return (
    <Markdown remarkPlugins={[gfm, wiki]} components={{ a: link, img: ({ alt }) => <em>{alt}</em> }}>
      {text}
    </Markdown>
  )
}

export const withoutHeader = (source) => source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')

const formats = [
  ['Bold', Bold, '**'],
  ['Italic', Italic, '*'],
  ['Inline code', Code, '`'],
  ['Checklist', ListChecks, '- [ ] '],
]

export function MarkdownField({
  value,
  onChange,
  document = false,
  rows = 5,
  label = document ? 'Markdown' : 'Details',
}) {
  const [preview, toggle] = useState(false)
  const input = useRef(null)
  function format(marker) {
    const field = input.current
    const { selectionStart: start, selectionEnd: end } = field
    const checklist = marker === '- [ ] '
    const from = checklist ? field.value.slice(0, start).lastIndexOf('\n') + 1 : start
    const selected = field.value.slice(from, end)
    const replacement = checklist ? selected.replace(/^/gm, marker) : marker + selected + marker
    field.focus()
    field.setRangeText(replacement, from, end)
    field.setSelectionRange(from + marker.length, from + replacement.length - (checklist ? 0 : marker.length))
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
  return (
    <div className="markdown-field">
      <div className="row wrap format-bar" role="group" aria-label="Markdown formatting">
        <strong>{label}</strong>
        {!preview &&
          formats.map(([name, Icon, marker]) => (
            <button
              key={name}
              type="button"
              className="icon"
              aria-label={name}
              title={name === 'Bold' ? 'Bold (Ctrl/⌘ B)' : name === 'Italic' ? 'Italic (Ctrl/⌘ I)' : name}
              onClick={() => format(marker)}
            >
              <Icon />
            </button>
          ))}
        <span className="grow" />
        <button
          type="button"
          className="plain"
          onClick={() => {
            toggle(!preview)
            if (preview) requestAnimationFrame(() => input.current?.focus())
          }}
        >
          {preview ? (
            <>
              <SquarePen /> Write
            </>
          ) : (
            <>
              <Eye /> Preview
            </>
          )}
        </button>
      </div>
      <textarea
        ref={input}
        hidden={preview}
        aria-label={label}
        data-focus={document || undefined}
        value={value}
        rows={rows}
        placeholder="Write Markdown…"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
          const key = e.key.toLowerCase()
          if (key !== 'b' && key !== 'i') return
          e.preventDefault()
          format(key === 'b' ? '**' : '*')
        }}
      />
      {preview && (
        <div className="markdown draft-preview">
          <MarkdownBody
            preview
            text={(document ? withoutHeader(value) : value) || 'Nothing to preview yet.'}
          />
        </div>
      )}
    </div>
  )
}

export function InlineEditor({
  title,
  save,
  onClose,
  children,
  submit = 'Save changes',
  footer,
  stale,
  refreshAfterSave = true,
}) {
  const { refresh } = useProject()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const form = useRef(null)
  useLayoutEffect(() => {
    const root = form.current
    const parent = root.parentElement
    const focus = root.querySelector('[data-focus]') || root.querySelector('input, textarea, select')
    focus?.focus()
    if (parent.matches('.card, .idea')) parent.scrollIntoView({ block: 'start', inline: 'nearest' })
    return () => {
      requestAnimationFrame(() => parent.querySelector('[data-edit]')?.focus({ preventScroll: true }))
    }
  }, [])
  async function commit(e) {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const after = await save()
      if (refreshAfterSave) await refresh()
      if (form.current) delete form.current.dataset.dirty
      onClose()
      after?.()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <form
      ref={form}
      className="inline-editor"
      aria-label={title}
      onSubmit={commit}
      onChange={() => {
        setError('')
        form.current.dataset.dirty = 'true'
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || busy) return
        if (e.key === 'Escape') {
          e.preventDefault()
          onClose()
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key.toLowerCase() === 's')) {
          e.preventDefault()
          e.currentTarget.requestSubmit()
        }
      }}
    >
      <fieldset className="fields" disabled={busy}>
        <div className="edit-actions">
          <div className="row wrap">
            <span className="grow" />
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="primary" title="Save (Ctrl/⌘ + Enter)">
              {busy ? 'Saving…' : submit}
            </button>
          </div>
          {(error || (stale && !busy)) && (
            <p className="warning" role="alert">
              {error || 'File changed on disk. Copy your draft before cancelling and reopening.'}
            </p>
          )}
        </div>
        {children}
        {footer}
      </fieldset>
    </form>
  )
}
