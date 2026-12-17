import startPool from '../01-run/index.js'
import startUi, { sync, showSummary } from '../01-run/builds/ui.js'
// import startUi, { sync, showSummary } from '../01-run/dev.js'

// run the pool with the live ui, write through a writer, and end with the report
// resolves with the pool's final state, or null if the user quit early
const runPool = async function (opts, writer) {
  const boss = await startPool({ ...opts, writer: writer.write })
  // every change in the pool lands in the ui store
  sync(boss.state)
  boss.on('state', sync)
  boss.on('warn', (w) => console.error(`[w${w.worker}] ${w.message}`))

  const ui = startUi(boss)
  let quit = false
  let result = null
  // finished, or ended early: replace the live page with the report
  const done = new Promise((resolve) => {
    boss.on('done', async (state) => {
      ui.close({ clear: true })
      const extra = await writer.summary(state)
      await writer.close()
      if (!quit) {
        await showSummary(state, boss.opts, extra)
        result = state
      }
      resolve()
    })
  })
  // quitting the ui early stops the pool too, with no report
  // (the ui also closes when the pool finishes, so only count it as a quit if the pool is still going)
  await ui.done
  if (!boss.closing) {
    quit = true
    await boss.close()
  }
  await done
  return result
}

export default runPool
