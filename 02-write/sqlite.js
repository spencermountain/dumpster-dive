import { DatabaseSync } from 'node:sqlite'
import { pathFor, columns } from './_lib.js'

// one row per page in a sqlite file, with the xs columns. needs node 22.13 or newer
// categories is a json array, booleans are 0/1

const schema = `CREATE TABLE pages (
  title TEXT,
  pageID INTEGER,
  wikidata TEXT,
  description TEXT,
  intro TEXT,
  image TEXT,
  categories TEXT,
  redirect TEXT,
  isDisambiguation INTEGER,
  isStub INTEGER
)`
const insertSql = `INSERT INTO pages (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`

// sqlite takes numbers, strings, null - not booleans, arrays or undefined
const toValue = function (val) {
  if (val === undefined || val === null) {
    return null
  }
  if (typeof val === 'boolean') {
    return val ? 1 : 0
  }
  if (Array.isArray(val)) {
    return JSON.stringify(val)
  }
  return val
}

const makeWriter = async function (opts = {}) {
  const path = pathFor(opts, 'sqlite')
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('DROP TABLE IF EXISTS pages')
  db.exec(schema)
  const insert = db.prepare(insertSql)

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
      ['rows', `${rows.toLocaleString()} in pages`],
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
