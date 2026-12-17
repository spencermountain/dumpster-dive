import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import startPool from '../01-run/index.js'
import makeWriter from '../02-write/index.js'

// the smallest wikipedia: one ~1mb part, kept in ./fixtures so the tests run offline
// (the same file the pool would download, so it also covers reading a local dump)
const fixture = fileURLToPath(new URL('./fixtures/srnwiki-2026-12-01-p2p4050.xml.bz2', import.meta.url))
const opts = { lang: 'srn', project: 'wikipedia', format: 'json-xs', files: [fixture] }
const dir = await mkdtemp(join(tmpdir(), 'dumpster-srn-'))
after(() => rm(dir, { recursive: true, force: true }))

// run the pool to the end, headless, with one writer function
const run = async function (write, format = opts.format) {
  const boss = await startPool({ ...opts, format, writer: write })
  boss.on('warn', (w) => console.error(w))
  return new Promise((resolve) => boss.on('done', resolve))
}

test('srn wikipedia lands in every writer', async () => {
  const names = ['duckdb', 'sqlite', 'json-nl', 'none']
  const writers = await Promise.all(names.map((name) => makeWriter(name, { base: join(dir, 'srn') })))
  // one download, fanned out to all of them
  const state = await run(async (batch) => {
    await Promise.all(writers.map((w) => w.write(batch)))
  })
  assert.equal(state.jobs.done, 1, 'one dump file, finished')
  assert.equal(state.totals.errors, 0, 'no errors')
  assert.ok(state.totals.written > 1000, `wrote ${state.totals.written} pages`)
  assert.equal(state.totals.written, state.totals.complete, 'every kept page was written')

  for (const [i, w] of writers.entries()) {
    assert.equal(await w.count(), state.totals.written, `${names[i]} has every row`)
    await w.close()
  }
  // the ndjson file, line by line
  const lines = (await readFile(join(dir, 'srn.ndjson'), 'utf8')).trim().split('\n')
  assert.equal(lines.length, state.totals.written, 'one line per page')
  const page = JSON.parse(lines[0])
  assert.ok(page.title, 'a line has a title')
  assert.ok(Array.isArray(page.categories), 'and categories')
})

// the larger json sizes and the rendered formats change the table shape
for (const format of ['json-xl', 'markdown']) {
  test(`srn wikipedia as ${format}`, async () => {
    const names = ['duckdb', 'sqlite', 'json-nl']
    const writers = await Promise.all(
      names.map((name) => makeWriter(name, { base: join(dir, format), format }))
    )
    const state = await run(async (batch) => {
      await Promise.all(writers.map((w) => w.write(batch)))
    }, format)
    assert.equal(state.writeQueue.errors, 0, 'every batch was written')
    for (const [i, w] of writers.entries()) {
      assert.equal(await w.count(), state.totals.written, `${names[i]} has every row`)
      await w.close()
    }
    const line = (await readFile(join(dir, `${format}.ndjson`), 'utf8')).split('\n')[0]
    const page = JSON.parse(line)
    const key = format === 'markdown' ? 'md' : 'sections'
    assert.ok(key in page, `a ${format} page has ${key}`)
  })
}
