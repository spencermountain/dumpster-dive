import React from 'react'
import { Box, Text } from 'ink'
import { useSnapshot } from 'valtio'
import { store } from '../store.js'
import { Show } from '../components/lib.jsx'
import Lang from './Lang/Index.jsx'
import Namespace from './Namespace/Index.jsx'
import Include from './Include/Index.jsx'
import Project from './Project/Index.jsx'
import Source from './Source/Index.jsx'
import Path from './Path/Index.jsx'
import Writer from './Writer/Index.jsx'
import Format from './Format/Index.jsx'
import Confirm from './Confirm/Index.jsx'

const pages = {
  project: Project,
  lang: Lang,
  namespaces: Namespace,
  include: Include,
  source: Source,
  path: Path,
  writer: Writer,
  format: Format,
  confirm: Confirm
}

const Page = function () {
  const { livePage } = useSnapshot(store)
  const PageComponent = pages[livePage]
  return (
    <Box>
      <Show condition={PageComponent}>
        <PageComponent />
      </Show>
      <Show condition={!PageComponent}>
        <Text dimColor>{'Error: no page ' + livePage}</Text>
      </Show>
    </Box>
  )
}
export default Page
