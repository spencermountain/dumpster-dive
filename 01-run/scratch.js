import startPool from './index.js'
// the ui is jsx, bundled by `pnpm build`
import startUi, { sync, showSummary } from './builds/ui.js'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const opts = {
  lang: 'fr',
  project: 'wikipedia',
  date: '2026-10-01',
  // local files skip the download; .xml files skip the decoder
  // files: ['/Users/spencer/Desktop/afwiki-2026-10-01-p2p470034.xml.bz2'],
  // decoder: 'bzip2',
  maxQueue: 5,
  // stand-in for a database write
  writer: async (batch) => {
    await wait(20)
    return batch.length
  },
  // a writer plugin can add its own lines to the summary screen
  summary: async () => [['writer', 'dummy writer, nothing persisted']]
}

const boss = await startPool(opts)
// every change in the pool lands in the ui store
sync(boss.state)
boss.on('state', sync)

const ui = startUi(boss)
let quit = false
// finished, or ended early: replace the live page with the report
boss.on('done', async (state) => {
  ui.close({ clear: true })
  if (!quit) {
    const extra = opts.summary ? await opts.summary(state) : []
    await showSummary(state, boss.opts, extra)
  }
})

// quitting the ui early stops the pool too, with no report
// (the ui also closes when the pool finishes, so only count it as a quit if the pool is still going)
await ui.done
if (!boss.closing) {
  quit = true
  await boss.close()
}
