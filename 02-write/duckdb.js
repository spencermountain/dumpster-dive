import { totalmem } from 'node:os'
import { DuckDBInstance } from '@duckdb/node-api'
import { readSchema, pathFor, sizeOf, extraOf } from './_lib.js'

// one row per page in a duckdb file, using wtf_wikipedia's schema for the run's json size
// text/html/markdown runs get the xs table plus one text column
// a real writer plugin lives in its own repo; this one exists so a full run can be queried

// duckdb takes 80% of ram by default. beside two parsing workers and a decoder that pushes a
// laptop into swap, and the whole run stalls for a minute at every checkpoint
// (afwiki at xl on an 8gb machine: 288s uncapped, 165s at 1gb). a quarter of ram is plenty
const MEMORY_SHARE = 0.25
const MIN_MEMORY_MB = 512
const THREADS = 2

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
  const memoryMb = Math.max(MIN_MEMORY_MB, Math.floor((totalmem() / 1e6) * MEMORY_SHARE))
  await conn.run(`SET memory_limit = '${memoryMb}MB'`)
  await conn.run(`SET threads = ${THREADS}`)
  // rows arrive in dump order anyway, and keeping that order costs memory on insert
  await conn.run('SET preserve_insertion_order = false')
  // each run starts from an empty table, unless it resumes an earlier one
  if (!opts.append) {
    await conn.run('DROP TABLE IF EXISTS pages')
  }
  const schema = await readSchema('duckdb', size)
  await conn.run(schema.replace('CREATE TABLE pages', 'CREATE TABLE IF NOT EXISTS pages'))
  if (extra) {
    await conn.run(`ALTER TABLE pages ADD COLUMN IF NOT EXISTS ${extra} VARCHAR`)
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
