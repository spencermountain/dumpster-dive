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

export { pathFor, columns }
