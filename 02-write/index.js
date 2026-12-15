// writers by the setup dialogue's id. each resolves to { write(batch), count(), summary(state), close() }
// opts.path names the output file; otherwise opts.base + the writer's own extension
const writers = {
  duckdb: () => import('./duckdb.js'),
  sqlite: () => import('./sqlite.js'),
  filesystem: () => import('./json-nl.js'),
  'json-nl': () => import('./json-nl.js'),
  none: () => import('./none.js')
}

const makeWriter = async function (name, opts = {}) {
  if (!writers[name]) {
    throw new Error(`no '${name}' writer. have: ${Object.keys(writers).join(', ')}`)
  }
  const { default: make } = await writers[name]()
  return make(opts)
}

export const available = Object.keys(writers)
export default makeWriter
