// ask the setup questions, then run the pool with those answers
//   node run.js                          download from wikimedia, or parse the local path typed in setup
//   node run.js ./a.xml.bz2 ./b.xml.bz2   parse these local dump files instead, when 'Local Dump' is picked
//   node run.js --skip 2                 resume: the first two dump files were finished by an earlier run,
//                                        so go straight to the third, adding to the output already there
// both ink apps are used from their builds: run `pnpm build` at the root after changing them
// (swap in the dev line to run straight from source instead)
import dialogue from './00-setup/builds/app.js'
// import dialogue from './00-setup/dev.js'
import makeWriter from './02-write/index.js'
import runPool from './lib/run-pool.js'
import localFiles from './lib/local-files.js'

// --skip N comes off the command line; whatever is left are local dump files
const args = process.argv.slice(2)
const skipAt = args.findIndex((arg) => arg === '--skip' || arg.startsWith('--skip='))
let skipFiles = 0
if (skipAt !== -1) {
  const [flag, value] = args[skipAt].split('=')
  skipFiles = Number(value ?? args[skipAt + 1]) || 0
  args.splice(skipAt, value === undefined && flag === '--skip' ? 2 : 1)
}

const setup = await dialogue()
// escaped out of the dialogue
if (!setup) {
  process.exit(0)
}
const { lang, project, format, source, path, namespaces, include } = setup
// a local dump: the files named on the command line, or whatever is at the path from setup
let files
if (source === 'local') {
  files = args.length > 0 ? args : await localFiles(path)
  if (files.length === 0) {
    console.error(`no dump files at ${path}`)
    process.exit(1)
  }
}
// output lands beside this file, as enwiki.duckdb, enwiki.sqlite, enwiki.ndjson ...
const proj = project === 'wikipedia' ? `${lang}wiki` : `${lang}${project}`
// a resumed run keeps what the earlier one wrote
const writer = await makeWriter(setup.writer, { base: `./${proj}`, format, append: skipFiles > 0 })

await runPool(
  {
    lang,
    project,
    format,
    namespaces,
    include,
    files,
    skipFiles
  },
  writer
)
