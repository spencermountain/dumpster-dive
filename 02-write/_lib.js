import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

// the CREATE TABLE that wtf_wikipedia ships for one dialect and json size, eg ('sqlite', 'sm')
// (wtf_wikipedia/schema/builds/, generated from the parser's own description of its json)
const readSchema = async function (dialect, size) {
  const pkg = fileURLToPath(import.meta.resolve('wtf_wikipedia/package.json'))
  const file = new URL(`./schema/builds/${dialect}/${size}.sql`, `file://${pkg}`)
  return readFile(file, 'utf8')
}

// './pages' + 'duckdb' → './pages.duckdb', unless a full path was given
// opts.append (a resumed run) keeps what an earlier run wrote there
const pathFor = function (opts, ext) {
  if (opts.path) {
    return opts.path
  }
  return `${opts.base || './pages'}.${ext}`
}

// the json size a run's format maps to: 'json-md' → 'md', and the rendered formats ride on xs
const sizeOf = (format = 'json-xs') => (format.startsWith('json-') ? format.slice(5) : 'xs')

// the rendered formats add one text column to the xs shape, named like the property
const extraColumns = { text: 'text', html: 'html', markdown: 'md' }
const extraOf = (format = 'json-xs') => extraColumns[format] || null

export { readSchema, pathFor, sizeOf, extraOf }
