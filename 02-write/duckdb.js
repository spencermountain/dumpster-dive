import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { DuckDBInstance } from '@duckdb/node-api'
import { pathFor, sizeOf, extraOf } from './_lib.js'

// one row per page in a duckdb file, using wtf_wikipedia's schema for the run's json size
// text/html/markdown runs get the xs table plus one text column
// a real writer plugin lives in its own repo; this one exists so a full run can be queried

// the CREATE TABLE shipped with the parser, for one size
const readSchema = async function (size) {
  const pkg = fileURLToPath(import.meta.resolve('wtf_wikipedia/package.json'))
  const file = new URL(`./schema/duckdb/${size}.sql`, `file://${pkg}`)
  return readFile(file, 'utf8')
}

// the table's columns as from_json's structure, eg. [{"title":"VARCHAR","categories":"VARCHAR[]",...}]
// taking the types from the table keeps nested structs and JSON columns in step with the schema
const structureOf = async function (conn) {
  const sql = `SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name = 'pages' ORDER BY ordinal_position`
  const rows = (await conn.runAndReadAll(sql)).getRows()
  return JSON.stringify([Object.fromEntries(rows)])
}

const makeWriter = async function (opts = {}) {
  const path = pathFor(opts, 'duckdb')
  const size = sizeOf(opts.format)
  const extra = extraOf(opts.format)
  const db = await DuckDBInstance.create(path)
  const conn = await db.connect()
  // each run starts from an empty table
  await conn.run('DROP TABLE IF EXISTS pages')
  await conn.run(await readSchema(size))
  if (extra) {
    await conn.run(`ALTER TABLE pages ADD COLUMN ${extra} VARCHAR`)
  }
  // one batch of pages arrives as a json string, and lands as rows
  const structure = await structureOf(conn)
  const insert = await conn.prepare(
    `INSERT INTO pages SELECT * FROM (SELECT unnest(from_json($1, '${structure}'), max_depth := 2))`
  )

  const write = async function (batch) {
    if (batch.length === 0) {
      return
    }
    insert.bindVarchar(1, JSON.stringify(batch))
    const result = await insert.run()
    result.closeSync()
  }
  // rows in the table right now
  const count = async function () {
    const reader = await conn.runAndReadAll('SELECT count(*) FROM pages')
    return Number(reader.getRows()[0][0])
  }
  // lines for the final report
  const summary = async function () {
    const rows = await count()
    return [
      ['rows', `${rows.toLocaleString()} in pages (${size}${extra ? ` + ${extra}` : ''})`],
      ['database', path],
      ['query', `duckdb ${path} "SELECT title, intro FROM pages LIMIT 5"`]
    ]
  }
  const close = async function () {
    insert.destroySync()
    conn.closeSync()
    db.closeSync()
  }
  return { write, count, summary, close }
}

export default makeWriter
