import makeWriter from './02-write/index.js'
import runPool from './lib/run-pool.js'

// tiny wiki, <1mb download - good for kicking the tires
//   node scratch.js            → ./srnwiki.duckdb
//   node scratch.js sqlite     → ./srnwiki.sqlite
//   node scratch.js json-nl    → ./srnwiki.ndjson
const name = process.argv[2] || 'duckdb'
const writer = await makeWriter(name, { base: './srnwiki' })

await runPool({ lang: 'srn', project: 'wikipedia', format: 'json-xs' }, writer)
