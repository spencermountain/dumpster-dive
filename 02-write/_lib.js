// './pages' + 'duckdb' → './pages.duckdb', unless a full path was given
const pathFor = function (opts, ext) {
  if (opts.path) {
    return opts.path
  }
  return `${opts.base || './pages'}.${ext}`
}

// the xs columns every row-based writer stores, in order
const columns = [
  'title',
  'pageID',
  'wikidata',
  'description',
  'intro',
  'image',
  'categories',
  'redirect',
  'isDisambiguation',
  'isStub'
]

// the json size a run's format maps to: 'json-md' → 'md', and the rendered formats ride on xs
const sizeOf = (format = 'json-xs') => (format.startsWith('json-') ? format.slice(5) : 'xs')

// the rendered formats add one text column to the xs shape, named like the property
const extraColumns = { text: 'text', html: 'html', markdown: 'md' }
const extraOf = (format = 'json-xs') => extraColumns[format] || null

export { pathFor, columns, sizeOf, extraOf }
