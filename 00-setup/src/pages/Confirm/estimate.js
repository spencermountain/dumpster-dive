import { lookAt } from '../Path/files.js'

// a rough runtime for a dump, from its compressed size, or failing that its page count
// each worker downloads and parses one part file at a time, so a run takes as long as its
// largest part, or the whole dump split across the workers, whichever is longer
// measured dec 2026, downloading from wikimedia on a laptop:
//   nnwiki  182mb               406,298 pages   1m:35s
//   elwiki  750mb               767,108 pages   4m:37s
//   ptwiki  2.3gb + 1.8gb     6,237,475 pages  15m:53s   (two parts, two workers)
// the rates are per worker: 3.2gb of largest-parts in 1,325s
const BYTES_PER_SEC = 2.4e6
const PAGES_PER_SEC = 3500
const WORKERS = 2 // 01-run's default
const PAGES_PER_PART = 3.5e6 // wikimedia splits a dump into parts of roughly this many pages
const TIMEOUT = 5000 // ms, for all the lookups together
// a plain .xml dump is about this many times the size of its .bz2
const XML_RATIO = 5

const host = 'https://dumps.wikimedia.org/other/mediawiki_content_current'

const projOf = (lang, project) => (project === 'wikipedia' ? `${lang}wiki` : `${lang}${project}`)

const get = async function (url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`)
  }
  return response.text()
}

// '25gb', '178mb'
const niceBytes = function (bytes) {
  const units = ['b', 'kb', 'mb', 'gb', 'tb']
  let total = bytes
  let unit = 0
  while (total >= 1000 && unit < units.length - 1) {
    total /= 1000
    unit += 1
  }
  return `${total.toFixed(total < 10 ? 1 : 0)}${units[unit]}`
}

// '7.2m', '406k'
const niceCount = function (num) {
  if (num >= 1e6) {
    return `${(num / 1e6).toFixed(1)}m`
  }
  if (num >= 1e3) {
    return `${Math.round(num / 1e3)}k`
  }
  return String(num)
}

// '2h:10m' past an hour, otherwise '1m:35s'
const niceTime = function (seconds) {
  const secs = Math.max(0, Math.round(seconds))
  const pad = (n) => String(n).padStart(2, '0')
  if (secs >= 3600) {
    return `${Math.floor(secs / 3600)}h:${pad(Math.floor((secs % 3600) / 60))}m`
  }
  return `${Math.floor(secs / 60)}m:${pad(secs % 60)}s`
}

// total compressed bytes of the newest dump, from wikimedia's directory listings
const dumpBytes = async function (lang, project, signal) {
  const base = `${host}/${projOf(lang, project)}/`
  const dates = [...(await get(base, signal)).matchAll(/href="(\d{4}-\d{2}-\d{2})\/"/g)].map((m) => m[1])
  const date = dates.sort().pop()
  const listing = await get(`${base}${date}/xml/bzip2/`, signal)
  // each row: '<a href="x.xml.bz2">x.xml.bz2</a>   08-Dec-2026 02:26   181991625'
  const sizes = [...listing.matchAll(/\.xml\.bz2<\/a>\s+\S+ \S+\s+(\d+)/g)].map((m) => Number(m[1]))
  if (sizes.length === 0) {
    throw new Error('no dump files listed')
  }
  const bytes = sizes.reduce((sum, n) => sum + n, 0)
  return { bytes, files: sizes.length, largest: Math.max(...sizes) }
}

// the work the busiest worker gets: its one big part, or an even share of everything
const perWorker = (total, largest, parts) => Math.max(largest, total / Math.min(WORKERS, parts))

// every page in the wiki, from its own api
const pageCount = async function (lang, project, signal) {
  const url = `https://${lang}.${project}.org/w/api.php?action=query&meta=siteinfo&siprop=statistics&format=json`
  const data = JSON.parse(await get(url, signal))
  const pages = data?.query?.statistics?.pages
  if (!pages) {
    throw new Error('no page count')
  }
  return pages
}

// { seconds, basis } for the confirm page, or null when nothing could be looked up
const getEstimate = async function (lang, project) {
  const signal = AbortSignal.timeout(TIMEOUT)
  try {
    const { bytes, files, largest } = await dumpBytes(lang, project, signal)
    const plural = files === 1 ? 'file' : 'files'
    const seconds = perWorker(bytes, largest, files) / BYTES_PER_SEC
    return { seconds, basis: `${niceBytes(bytes)} in ${files} ${plural}` }
  } catch {
    // the listing can be missing or slow; try the page count instead
  }
  try {
    const pages = await pageCount(lang, project, signal)
    // no listing, so guess the parts are even
    const parts = Math.max(1, Math.ceil(pages / PAGES_PER_PART))
    const seconds = perWorker(pages, pages / parts, parts) / PAGES_PER_SEC
    return { seconds, basis: `${niceCount(pages)} pages` }
  } catch {
    return null
  }
}

// a local file or folder of them: parsing runs at about the download rate, so the same
// bytes-per-second applies. null when nothing is there
const estimateFiles = function (path) {
  const files = lookAt(path)
  if (!files || files.length === 0) {
    return null
  }
  const sizes = files.map((f) => (f.path.endsWith('.bz2') ? f.size : f.size / XML_RATIO))
  const bytes = sizes.reduce((sum, n) => sum + n, 0)
  const plural = files.length === 1 ? 'file' : 'files'
  const seconds = perWorker(bytes, Math.max(...sizes), sizes.length) / BYTES_PER_SEC
  return { seconds, basis: `${niceBytes(bytes)} in ${files.length} ${plural}` }
}

export { niceTime, niceBytes, niceCount, estimateFiles }
export default getEstimate
