import React from 'react'
import { Box } from 'ink'
import { store } from '../../store.js'
import MultiPick from '../../components/MultiPick.jsx'

// page types the parse step can leave out. unchecked ones are skipped in 01-run
const list = [
  { id: 'redirects', label: 'Redirects', description: 'pages that only point to another title' },
  { id: 'stubs', label: 'Stubs', description: 'very short articles', isDefault: true },
  {
    id: 'disambiguation',
    label: 'Disambiguation',
    description: 'pages listing same-named topics',
    isDefault: true
  }
]

const Page = () => {
  return (
    <Box flexDirection="column">
      <MultiPick
        title="Include"
        description="Which kinds of pages to keep"
        list={list}
        onDone={(obj) => (store.userState.include = obj)}
      />
    </Box>
  )
}

export default Page
