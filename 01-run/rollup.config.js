import { isAbsolute } from 'node:path'

// env.js must run before react is evaluated, so it stays its own import at the top of the bundle
const isEnv = (id) => id.endsWith('/env.js')

// bundle the jsx ui into one plain-js file, keeping ink/react/valtio external
export default {
  input: 'ui/render.js',
  external: (id) => (!id.startsWith('.') && !isAbsolute(id)) || isEnv(id),
  jsx: 'react',
  output: {
    file: 'builds/ui.js',
    format: 'es',
    sourcemap: false,
    // where the bundle finds env.js, from builds/
    paths: (id) => (isEnv(id) ? '../ui/env.js' : id)
  }
}
