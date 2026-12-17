import { createWriteStream } from 'node:fs'
import { once } from 'node:events'
import { pathFor } from './_lib.js'

// one json object per line, in whatever shape the parse step produced
const makeWriter = async function (opts = {}) {
  const path = pathFor(opts, 'ndjson')
  // a resumed run adds to the file
  const stream = createWriteStream(path, { flags: opts.append ? 'a' : 'w' })
  let rows = 0
  let bytes = 0

  const write = async function (batch) {
    if (batch.length === 0) {
      return
    }
    const text = batch.map((page) => JSON.stringify(page)).join('\n') + '\n'
    bytes += text.length
    rows += batch.length
    // wait for the file when its buffer is full
    if (!stream.write(text)) {
      await once(stream, 'drain')
    }
  }
  const count = async () => rows
  const summary = async function () {
    return [
      ['lines', `${rows.toLocaleString()} pages, ${Math.round(bytes / 1e6)}mb`],
      ['file', path],
      ['query', `head -c 400 ${path}`]
    ]
  }
  // flush, and wait for the file to close
  const close = async function () {
    stream.end()
    await once(stream, 'close')
  }
  return { write, count, summary, close }
}

export default makeWriter
