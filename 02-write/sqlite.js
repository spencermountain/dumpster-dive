import { DatabaseSync } from 'node:sqlite'
import { pathFor, columns as xsColumns, sizeOf, extraOf } from './_lib.js'

// one row per page in a sqlite file. needs node 22.13 or newer
// the xs columns are plain; anything nested (categories, infobox, sections) is json text,
// so query it with json_extract(). booleans are 0/1

const xsTypes = {
  title: 'TEXT',
  pageID: 'INTEGER',
  wikidata: 'TEXT',
  description: 'TEXT',
  intro: 'TEXT',
  image: 'TEXT',
  categories: 'TEXT',
  redirect: 'TEXT',
  isDisambiguation: 'INTEGER',
  isStub: 'INTEGER'
}
// the top-level keys each json size adds, all stored as json text
const added = {
  xs: [],
  sm: ['infobox', 'sections'],
  md: ['infobox', 'sections'],
  lg: ['infobox', 'sections'],
  xl: ['infobox', 'sections', 'wiki']
}

// sqlite takes numbers, strings, null - not booleans, objects or undefined
const toValue = function (val) {
  if (val === undefined || val === null) {
    return null
  }
  if (typeof val === 'boolean') {
    return val ? 1 : 0
  }
  if (typeof val === 'object') {
    return JSON.stringify(val)
  }
  return val
}

const makeWriter = async function (opts = {}) {
  const path = pathFor(opts, 'sqlite')
  const size = sizeOf(opts.format)
  const extra = extraOf(opts.format)
  const columns = [...xsColumns, ...(added[size] || []), ...(extra ? [extra] : [])]
  const defs = columns.map((col) => `${col} ${xsTypes[col] || 'TEXT'}`)
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('DROP TABLE IF EXISTS pages')
  db.exec(`CREATE TABLE pages (${defs.join(', ')})`)
  const insert = db.prepare(
    `INSERT INTO pages (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`
  )

  // one transaction per batch
  const write = async function (batch) {
    db.exec('BEGIN')
    batch.forEach((page) => {
      insert.run(...columns.map((col) => toValue(page[col])))
    })
    db.exec('COMMIT')
  }
  const count = async function () {
    return Number(db.prepare('SELECT count(*) AS n FROM pages').get().n)
  }
  const summary = async function () {
    const rows = await count()
    return [
      ['rows', `${rows.toLocaleString()} in pages (${columns.length} columns)`],
      ['database', path],
      ['query', `sqlite3 ${path} "SELECT title, intro FROM pages LIMIT 5"`]
    ]
  }
  const close = async function () {
    db.close()
  }
  return { write, count, summary, close }
}

export default makeWriter
