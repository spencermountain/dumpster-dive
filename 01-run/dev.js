import { tsImport } from 'tsx/esm/api'

// the ui straight from its jsx source, for development. the build is ./builds/ui.js
const ui = await tsImport('./ui/render.js', import.meta.url)

const { sync, showSummary, store } = ui
export { sync, showSummary, store }
export default ui.default
