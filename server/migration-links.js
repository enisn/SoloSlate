import { posix as path } from 'node:path'

// Only rewrite a path when its target is known. Keep labels, fragments, custom
// frontmatter, card order, line numbers and CRLF exactly as they were.
export function updateLinks(text, from, to, moves) {
  const lookup = (ref) => moves.get(ref) ?? moves.get(ref + '.md')?.slice(0, -3)
  const exact = (ref) => lookup(ref) ?? ref
  function markdown(body) {
    return body
      .replace(/(\[\[)([^|\]#\r\n]+)(?=[|#\]])/g, (_, open, ref) => open + exact(ref))
      .replace(/`([^`\r\n]+)`/g, (_, ref) => '`' + exact(ref) + '`')
      .replace(
        /^([ \t]*plan:[ \t]*)(["']?)([^\r\n]+?)\2([ \t]*)$/gm,
        (_, key, quote, ref, spaces) => key + quote + exact(ref) + quote + spaces,
      )
      .replace(
        /(\]\(<)([^>\r\n]+)(?=>\))|(\]\()([^()<>\s]+)(?=\))/g,
        (match, angle, enclosed, plain, simple) => {
          const raw = enclosed ?? simple
          if (/^(?:[a-z]+:|\/\/|#)/i.test(raw)) return match
          const [, url, suffix] = /^([^#?]*)(.*)$/.exec(raw)
          let ref
          try {
            ref = decodeURIComponent(url)
          } catch {
            return match
          }
          const local = path.join(path.dirname(from), ref)
          let target
          if (ref.startsWith('/')) {
            const moved = lookup(ref.slice(1))
            if (moved) target = '/' + moved
          } else if (to.startsWith('.soloslate/Boards/') && angle && ref.startsWith('../../')) {
            // [file](<../../...>) is a project-root reference in board syntax.
            const moved = lookup(ref.slice(6))
            if (moved) target = '../../' + moved
          } else if (lookup(local)) {
            target = path.relative(path.dirname(to), lookup(local))
          } else if (lookup(ref)) {
            target = lookup(ref)
          } else if (from !== to && !local.startsWith('../') && !from.startsWith('SoloSlate/')) {
            // A root Inbox note moved one level deeper. Rebase its local images
            // and links to unmoved files, too.
            target = path.relative(path.dirname(to), local)
          }
          if (!target || target === ref) return match
          return (
            (angle ?? plain) +
            target
              .split('/')
              .map((part) => encodeURIComponent(part).replaceAll('(', '%28').replaceAll(')', '%29'))
              .join('/') +
            suffix
          )
        },
      )
      .replace(
        /(?<![\w./-])(?:SoloSlate|Inbox|inbox|Docs\/Inbox|docs\/inbox)\/[^\s[<>\]`"']+?\.md(?=$|[\s.,;:)])/gu,
        (ref) => exact(ref),
      )
  }
  if (!from.endsWith('.canvas')) return markdown(text)
  // Keep unrelated canvas fields and formatting intact, even in custom nodes.
  return text.replace(/("(file|text)"\s*:\s*)("(?:[^"\\]|\\.)*")/g, (match, prefix, key, value) => {
    const original = JSON.parse(value)
    const next = key === 'file' ? exact(original) : markdown(original)
    return next === original ? match : prefix + JSON.stringify(next)
  })
}
