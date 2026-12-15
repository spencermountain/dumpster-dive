import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { DuckDBInstance } from '@duckdb/node-api'
import { pathFor } from './_lib.js'

// one row per page in a duckdb file, using wtf_wikipedia's xs schema
// a real writer plugin lives in its own repo; this one exists so a full run can be queried

// the xs columns, as from_json() wants them. larger json sizes just have extra keys, which are ignored
const structure = JSON.stringify([
  {
    title: 'VARCHAR',
    pageID: 'BIGINT',
    wikidata: 'VARCHAR',
    description: 'VARCHAR',
    intro: 'VARCHAR',
    image: 'VARCHAR',
    categories: ['VARCHAR'],
    redirect: 'VARCHAR',
    isDisambiguation: 'BOOLEAN',
    isStub: 'BOOLEAN'
  }
])
// one batch of pages arrives as a json string, and lands as rows
const insertSql = `INSERT INTO pages SELECT * FROM (SELECT unnest(from_json($1, '${structure}'), recursive := true))`

// the CREATE TABLE shipped with the parser
const readSchema = async function () {
  const pkg = fileURLToPath(import.meta.resolve('wtf_wikipedia/package.json'))
  const file = new URL('./schema/duckdb/xs.sql', `file://${pkg}`)
  return readFile(file, 'utf8')
}

const makeWriter = async function (opts = {}) {
  const path = pathFor(opts, 'duckdb')
  const db = await DuckDBInstance.create(path)
  const conn = await db.connect()
  // each run starts from an empty table
  await conn.run('DROP TABLE IF EXISTS pages')
  await conn.run(await readSchema())
  const insert = await conn.prepare(insertSql)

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
      ['rows', `${rows.toLocaleString()} in pages`],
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
