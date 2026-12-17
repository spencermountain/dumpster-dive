import { proxy } from 'valtio'

// shared ui state: a copy of boss.state
const store = proxy({
  workers: [],
  files: [],
  totals: { pages: 0, skipped: 0, complete: 0, errors: 0 },
  writeQueue: { queueLength: 0, total: 0, completed: 0, errors: 0 },
  jobs: { total: 0, pending: 0, done: 0 },
  ending: false,
  finished: false
})

// the boss reports every batch and every write, dozens of times a second. the ui only
// needs a snapshot every so often; fewer renders also means fewer distinct strings in
// ink's text caches, which never shrink
const INTERVAL = 250 // ms, four updates a second is plenty for a progress bar

let latest = null // a snapshot that arrived while the timer was running
let timer = null
// the interval is up: copy the newest held snapshot, if one arrived, and wait again
const flush = () => {
  timer = null
  if (latest !== null) {
    Object.assign(store, latest)
    latest = null
    timer = setTimeout(flush, INTERVAL)
  }
}
// copy a boss.state snapshot into the store now, and hold any others until the interval is up
const sync = (state) => {
  if (timer !== null) {
    latest = state
    return
  }
  Object.assign(store, state)
  timer = setTimeout(flush, INTERVAL)
}

export { sync }
export default store
