import makeWriter from './02-write/index.js'
import runPool from './lib/run-pool.js'

// tiny wiki, <1mb download - good for kicking the tires
//   node scratch.js            → ./srnwiki.duckdb
//   node scratch.js sqlite     → ./srnwiki.sqlite
//   node scratch.js json-nl    → ./srnwiki.ndjson
//   node scratch.js duckdb md  → the md json size (xs, sm, md, lg, xl, or text, html, markdown)
const name = process.argv[2] || 'duckdb'
const format = ['text', 'html', 'markdown'].includes(process.argv[3]) ? process.argv[3] : `json-${process.argv[3] || 'xs'}`
const writer = await makeWriter(name, { base: './srnwiki', format })

await runPool({ lang: 'srn', project: 'wikipedia', format }, writer)
