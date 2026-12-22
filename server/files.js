import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import pkg from '../package.json' with { type: 'json' }

export const app = pkg.name,
  stateDir = '.soloslate',
  inbox = stateDir + '/Inbox',
  exportsDir = stateDir + '/Exports'
export const limit = 2 * 1024 * 1024
export const digest = (text) => createHash('sha256').update(text).digest('hex')
export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}
export function relative(file) {
  return (
    typeof file === 'string' &&
    file.length > 0 &&
    !/[\\:\x00-\x1f]/.test(file) &&
    file.split('/').every((part) => part && part !== '.' && part !== '..' && part !== '.git')
  )
}

// The root is canonicalized once. Never follow links on the way to managed files.
export function locate(root, file, create = false) {
  check(relative(file), 'Invalid project path')
  let dir = root
  const parts = file.split('/'),
    base = parts.pop()
  for (const part of parts) {
    dir = path.join(dir, part)
    if (create && !fs.existsSync(dir)) fs.mkdirSync(dir)
    const stat = fs.lstatSync(dir, { throwIfNoEntry: false })
    check(!stat || stat.isDirectory(), 'Refusing a linked or invalid directory')
  }
  return path.join(dir, base)
}
export function read(root, file) {
  const name = locate(root, file)
  const stat = fs.lstatSync(name, { throwIfNoEntry: false })
  if (!stat) return null
  check(stat.isFile() && stat.size <= limit, 'Expected a regular file up to 2 MiB')
  const fd = fs.openSync(name, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    return fs.readFileSync(fd, 'utf8')
  } finally {
    fs.closeSync(fd)
  }
}
export function save(root, file, text, revision = null, { preserveMode = false } = {}) {
  check(Buffer.byteLength(text) <= limit, 'File too large')
  const name = locate(root, file, true)
  const tmp = path.join(path.dirname(name), '.' + randomUUID() + '.tmp')
  const conflict = 'File changed on disk. Reload before saving. Your edits are still here.'
  fs.writeFileSync(tmp, text, { flag: 'wx', mode: 0o600 })
  try {
    if (revision === null) {
      try {
        fs.linkSync(tmp, name)
      } catch (error) {
        check(error.code !== 'EEXIST', conflict, 409)
        throw error
      }
    } else {
      const current = read(root, file)
      check(current !== null && digest(current) === revision, conflict, 409)
      if (preserveMode) {
        const mode = fs.lstatSync(name).mode & 0o777
        check(mode & 0o222, 'Document is read-only', 403)
        fs.accessSync(name, fs.constants.W_OK)
        fs.chmodSync(tmp, mode)
      }
      fs.renameSync(tmp, name)
    }
  } finally {
    fs.rmSync(tmp, { force: true })
  }
  return digest(text)
}
export function slug(s) {
  return (
    s
      .trim()
      .toLowerCase()
      .replaceAll('ı', 'i')
      .normalize('NFKD')
      .replace(/\p{Mark}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 60)
      .replace(/^-|-$/g, '') || 'item'
  )
}
