import parseXml from './parse-xml.js'
import wtf from 'wtf_wikipedia'

// the non-json output shapes, by the setup dialogue's format id
const renders = {
  text: (doc) => doc.text(),
  html: (doc) => doc.html(),
  markdown: (doc) => doc.markdown()
}

// one page, in the shape the writer will get
const toFormat = function (doc, format) {
  // 'json-xs' → doc.json('xs')
  if (format.startsWith('json-')) {
    return doc.json(format.slice(5))
  }
  const render = renders[format] || renders.text
  return { title: doc.title(), pageID: doc.pageID(), [format]: render(doc) }
}

// page types a run can leave out, as the setup dialogue's { redirects, stubs, disambiguation } flags
// a missing flag means skip
const skipType = function (doc, include = {}) {
  if (include.redirects !== true && doc.isRedirect()) {
    return 'redirect'
  }
  if (include.disambiguation !== true && doc.isDisambiguation()) {
    return 'disambiguation'
  }
  if (include.stubs !== true && doc.isStub()) {
    return 'stub'
  }
  return null
}

const parsePage = function (xml, opts) {
  const { id, ns, title, text } = parseXml(xml)
  // try to skip early
  if (!title || !text || !id) {
    return { skipped: true, reason: 'empty' }
  }
  // skip by namespace
  const namespaces = opts.namespaces || {}
  if (namespaces[ns] !== true) {
    return { skipped: true, reason: 'namespace' }
  }
  const doc = wtf(text, { title, pageID: id })
  const reason = skipType(doc, opts.include)
  if (reason !== null) {
    return { skipped: true, reason }
  }
  return toFormat(doc, opts.format || 'json-xs')
}

export default parsePage
