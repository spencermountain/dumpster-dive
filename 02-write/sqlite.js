import { DatabaseSync } from 'node:sqlite'
import { readSchema, pathFor, sizeOf, extraOf } from './_lib.js'

// one row per page in a sqlite file, using wtf_wikipedia's sqlite schema for the run's json size.
// needs node 22.13 or newer. anything nested (categories, infobox, sections) is json text,
// so query it with json_extract(). booleans are 0/1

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
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  // a fresh table, unless this run resumes an earlier one
  if (!opts.append) {
    db.exec('DROP TABLE IF EXISTS pages')
  }
  const schema = await readSchema('sqlite', size)
  db.exec(schema.replace('CREATE TABLE pages', 'CREATE TABLE IF NOT EXISTS pages'))
  // the table's columns, in order, so inserts follow whatever the schema says
  const has = () => db.prepare('PRAGMA table_info(pages)').all().map((row) => row.name)
  if (extra && !has().includes(extra)) {
    db.exec(`ALTER TABLE pages ADD COLUMN ${extra} TEXT`)
  }
  const columns = has()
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
