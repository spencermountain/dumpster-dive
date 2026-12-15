// the dump dates wikimedia has for a project, newest first, eg. ['2026-12-01', '2026-11-01']
const getDates = async function (opts) {
  const { project, lang, host } = opts
  const proj = project === 'wikipedia' ? `${lang}wiki` : `${lang}${project}`
  const url = `${host}/other/mediawiki_content_current/${proj}/`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${response.status} fetching ${url}`)
  }
  const text = await response.text()
  const dates = [...text.matchAll(/href="(\d{4}-\d{2}-\d{2})\/"/g)].map((m) => m[1])
  return dates.sort().reverse()
}

export default getDates
