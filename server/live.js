import path from 'node:path'
import { watch } from 'chokidar'
import { isDoc } from './discovery.js'
import { stateDir } from './files.js'

// Native notifications in normal operation. On a watch failure keep serving
// edits from a periodic snapshot, even on mounts without reliable native events.
export function liveUpdates(root, current, refresh, { create = watch, pollMs = 2500 } = {}) {
  let watcher,
    quiet,
    deadline,
    poll,
    closed = false
  let rulesChanged = false
  function flush() {
    clearTimeout(quiet)
    clearTimeout(deadline)
    deadline = null
    if (closed) return
    refresh(poll ? 'poll' : 'watch')
    // Directories previously excluded may now contain visible documents.
    if (rulesChanged && !poll) {
      rulesChanged = false
      start()
    }
  }
  function change(event, file) {
    if (closed || poll) return
    if (file && path.basename(file) === '.gitignore') rulesChanged = true
    clearTimeout(quiet)
    quiet = setTimeout(flush, 120)
    deadline ??= setTimeout(flush, 750)
  }
  function fallback(error) {
    if (closed || poll) return
    console.warn('File watcher unavailable. Checking disk every ' + pollMs + ' ms.', error.message)
    poll = setInterval(flush, pollMs)
    flush()
    void watcher?.close()
  }
  function ignored(file, stat) {
    const rel = path.relative(root, file).split(path.sep).join('/')
    if (!rel) return false
    if (stat?.isFile() && !isDoc(rel) && path.basename(rel) !== '.gitignore') return true
    const state = current()
    if (
      rel === state.inbox ||
      rel.startsWith(state.inbox + '/') ||
      rel === stateDir ||
      rel.startsWith(stateDir + '/')
    )
      return false
    return state.excluded(rel, !!stat?.isDirectory())
  }
  function start() {
    void watcher?.close()
    try {
      watcher = create(root, {
        ignoreInitial: true,
        followSymlinks: false,
        ignored,
        atomic: 100,
        awaitWriteFinish: { stabilityThreshold: 90, pollInterval: 30 },
      })
      watcher.on('all', change).on('ready', change).on('error', fallback)
    } catch (error) {
      fallback(error)
    }
  }
  start()
  return async () => {
    closed = true
    clearTimeout(quiet)
    clearTimeout(deadline)
    clearInterval(poll)
    await watcher?.close()
  }
}
