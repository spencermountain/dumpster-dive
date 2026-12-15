// ask the setup questions, then run the pool with those answers
//   node run.js                         download from wikimedia
//   node run.js ./a.xml.bz2 ./b.xml.bz2  parse local dump files, when 'Local Dump' is picked
import dialogue from './00-setup/builds/app.js'
import makeWriter from './02-write/index.js'
import runPool from './lib/run-pool.js'

const setup = await dialogue()
// escaped out of the dialogue
if (!setup) {
  process.exit(0)
}
const { lang, project, format, source, namespaces, include } = setup
const files = process.argv.slice(2)
if (source === 'local' && files.length === 0) {
  console.error('pass the dump files to parse:  node run.js ./enwiki-p1p41242.xml.bz2')
  process.exit(1)
}
// output lands beside this file, as enwiki.duckdb, enwiki.sqlite, enwiki.ndjson ...
const proj = project === 'wikipedia' ? `${lang}wiki` : `${lang}${project}`
const writer = await makeWriter(setup.writer, { base: `./${proj}`, format })

await runPool(
  {
    lang,
    project,
    format,
    namespaces,
    include,
    files: source === 'local' ? files : undefined
  },
  writer
)
