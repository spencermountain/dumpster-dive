import { isAbsolute } from 'node:path'

// bundle the jsx ui into one plain-js file, keeping ink/react/valtio external
export default {
  input: 'ui/render.js',
  external: (id) => !id.startsWith('.') && !isAbsolute(id),
  jsx: 'react',
  output: {
    file: 'builds/ui.js',
    format: 'es',
    sourcemap: false
  }
}
