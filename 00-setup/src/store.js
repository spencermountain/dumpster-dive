import { proxy } from 'valtio'

const defaultState = {
  lang: null,
  project: null, // wikipedia, wiktionary
  format: null, // json, html
  source: null, // meta.wikimedia.org, local
  path: null, // a local dump file or folder, only asked for when source is local
  namespaces: null, // { 0: true, 4: true } by namespace number
  include: null, // { redirects: true, stubs: true, disambiguation: true } page types to keep
  writer: null // sqlite, duckdb
  // properties: null, // {summary, classification}
  // runtime: null //workers, chunks, resume
}
const order = Object.keys(defaultState)
// the pages this run gets: the path page only exists for a local dump
const pagesFor = (userState) => order.filter((key) => key !== 'path' || userState.source === 'local')
const CONFIRM = 'confirm' // final review page, kept out of userState

export const store = proxy({
  userState: { ...defaultState },
  confirmed: false,
  // getters
  get livePage() {
    const key = pagesFor(this.userState).find((k) => this.userState[k] === null)
    if (key === undefined && this.confirmed === false) {
      return CONFIRM
    }
    return key
  },
  // one entry per dialogue page, for the pagination indicator
  get steps() {
    const steps = pagesFor(this.userState).map((key) => ({ key, done: this.userState[key] !== null }))
    steps.push({ key: CONFIRM, done: this.confirmed })
    return steps
  },
  // actions
  confirm: () => {
    store.confirmed = true
  },
  // clear the previous answer so its page becomes live again
  // returns false when already on the first page
  goBack: () => {
    const live = store.livePage
    const pages = pagesFor(store.userState)
    const i = live === CONFIRM ? pages.length : pages.indexOf(live)
    if (i <= 0) {
      return false
    }
    store.userState[pages[i - 1]] = null
    return true
  }
})

export const resetStore = (initialState = {}) => {
  store.userState = { ...defaultState, ...structuredClone(initialState) }
  store.confirmed = false
}
