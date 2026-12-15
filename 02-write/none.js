// console-only: parsed pages are counted, and dropped
const makeWriter = async function () {
  let rows = 0
  const write = async function (batch) {
    rows += batch.length
  }
  const count = async () => rows
  const summary = async () => [['writer', `none - ${rows.toLocaleString()} pages dropped`]]
  const close = async () => {}
  return { write, count, summary, close }
}

export default makeWriter
