import fs from 'node:fs'
import path from 'node:path'
import ignore from 'ignore'
import { stateDir, exportsDir, read, digest, relative, limit } from './files.js'

const skip = new Set([
  '.git',
  '.obsidian',
  '.trash',
  '.hg',
  '.svn',
  '.aws',
  '.ssh',
  '.gnupg',
  'node_modules',
  'vendor',
  '.venv',
  'venv',
  '__pycache__',
  '.next',
  'coverage',
  'dist',
  'out',
  'build',
  'target',
  'Library',
  'Temp',
  'obj',
  'Logs',
  'UserSettings',
  '.cache',
  'worktrees',
  '.worktrees',
  '.idea',
  '.vs',
  '.gradle',
  '.nuxt',
  'Pods',
  'DerivedData',
  '.terraform',
  'playwright-report',
])
export const isDoc = (file) => /\.(md|markdown|mdx|txt|html?|canvas)$/i.test(file)
export function ignored(file) {
  return file.split('/').some((part) => skip.has(part) || part.startsWith('.env'))
}
export function category(file) {
  const f = file.toLowerCase(),
    base = path.posix.basename(f),
    folders = f.split('/').slice(0, -1)
  if (/road[-_ ]?map|^milestones?\./.test(base) || folders.includes('roadmaps')) return 'Roadmaps'
  if (base === 'skill.md' || folders.includes('skills')) return 'Skills'
  if (/^(agents|claude|gemini|copilot-instructions|cursor[-_]rules)\./.test(base)) return 'Agents'
  if (/^(todo|tasks?|backlog)\./.test(base)) return 'Tasks'
  if (/^(changelog|changes|release[-_ ]notes)\./.test(base)) return 'History'
  if (
    folders.some((d) => ['specs', 'specifications', 'designs', '.specify', 'gdd'].includes(d)) ||
    /[-_.](spec|design)\./.test(base)
  )
    return 'Specs'
  if (
    folders.some((d) => ['plans', 'planning', '.planning', 'phases', 'plan'].includes(d)) ||
    /(^|[-_.])plan\./.test(base)
  )
    return 'Plans'
  if (folders.some((d) => ['decisions', 'adr', 'adrs'].includes(d))) return 'Decisions'
  if (folders.some((d) => ['.ai', '.agents', '.claude', 'agents', '.cursor'].includes(d))) return 'Agents'
  if (/^readme\./.test(base)) return 'Overview'
  return 'Documents'
}
export function summarize(file, text) {
  const content = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/^```[^]*?^```.*$/gm, '')
  const title =
    content.match(/^#\s+(.+)$/m)?.[1].trim() || path.posix.basename(file, path.posix.extname(file))
  const tasks = content.match(/^\s*[-+*] \[[ xX]\] /gm) || []
  return {
    path: file,
    title: title.slice(0, 180),
    category: category(file),
    total: tasks.length,
    done: tasks.filter((t) => /\[x\]/i.test(t)).length,
    rev: digest(text),
  }
}

// A directory's ignore rules are relative to it. The same rules drive the watcher.
export function discover(root, cache = new Map()) {
  const docs = [],
    warnings = [],
    rules = new Map(),
    found = new Set()
  function excluded(file, isDir = false) {
    if (ignored(file) || !relative(file)) return true
    if (file === exportsDir || file.startsWith(exportsDir + '/')) return true
    if (file === stateDir || file.startsWith(stateDir + '/')) return false
    const parts = file.split('/')
    for (let i = 0; i < parts.length; i++) {
      const filter = rules.get(parts.slice(0, i).join('/'))
      if (filter?.ignores(parts.slice(i).join('/') + (isDir ? '/' : ''))) return true
    }
    return false
  }
  function visit(dir) {
    const prefix = dir ? dir + '/' : ''
    let entries
    try {
      entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true })
      const gitignore = read(root, prefix + '.gitignore')
      if (gitignore) rules.set(dir, ignore().add(gitignore))
    } catch {
      warnings.push('Cannot scan ' + (dir || '.'))
      return
    }
    for (const item of entries) {
      const file = prefix + item.name
      if (file === stateDir + '/Boards' || item.isSymbolicLink() || excluded(file, item.isDirectory()))
        continue
      if (item.isDirectory()) {
        visit(file)
        continue
      }
      if (!item.isFile() || !isDoc(file)) continue
      try {
        const stat = fs.lstatSync(path.join(root, file))
        if (stat.size > limit) {
          warnings.push('Over 2 MiB • ' + file)
          continue
        }
        const key = [stat.ctimeMs, stat.mtimeMs, stat.size, stat.ino].join(':')
        let record = cache.get(file)
        if (record?.key !== key) {
          const text = read(root, file)
          if (text === null || text.includes('\0')) continue
          record = { key, doc: { ...summarize(file, text), modified: stat.mtimeMs } }
          cache.set(file, record)
        }
        docs.push(record.doc)
        found.add(file)
      } catch {
        warnings.push('Cannot read ' + file)
      }
    }
  }
  visit('')
  for (const key of cache.keys()) if (!found.has(key)) cache.delete(key)
  docs.sort((a, b) => b.modified - a.modified || a.path.localeCompare(b.path))
  return { docs, warnings, excluded }
}
