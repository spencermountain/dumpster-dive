import React, { useState } from 'react'
import { Box, Text, useInput } from 'ink'
import { store } from '../../store.js'
import Header from '../../components/Header.jsx'
import { niceBytes } from '../Confirm/estimate.js'
import { cleanPath, lookAt } from './files.js'

// what was found at the typed path, in green, or why it can't be used, in red
const Found = ({ text, files }) => {
  if (text === '') {
    return <Text dimColor>type or paste a path, then enter</Text>
  }
  if (files === null) {
    return <Text color="red">nothing found there</Text>
  }
  if (files.length === 0) {
    return <Text color="red">no .xml.bz2 files in that folder</Text>
  }
  const bytes = files.reduce((sum, f) => sum + f.size, 0)
  const what = files.length === 1 ? '1 file' : `${files.length} files`
  return (
    <Text color="green">
      {what}, {niceBytes(bytes)}
    </Text>
  )
}

// a one-line text field for the path of a dump file, or a folder of them
const Page = () => {
  const [text, setText] = useState('')
  const files = lookAt(cleanPath(text))
  const usable = files !== null && files.length > 0

  useInput((input, key) => {
    if (key.return || key.rightArrow) {
      if (usable) {
        store.userState.path = cleanPath(text)
      }
      return
    }
    if (key.backspace || key.delete) {
      setText((prev) => prev.slice(0, -1))
      return
    }
    // arrows, tab and shortcuts are not text (left-arrow goes back a page)
    if (key.ctrl || key.meta || key.tab || key.escape || key.upArrow || key.downArrow || key.leftArrow) {
      return
    }
    // a pasted path arrives as one chunk
    setText((prev) => prev + input)
  })
  return (
    <Box flexDirection="column" paddingX={2} paddingBottom={2}>
      <Header title="Local dump" description="A .xml.bz2 file, or a folder of them" />
      <Box
        flexDirection="column"
        borderStyle="single"
        borderColor="grey"
        borderTop={false}
        borderLeft={true}
        borderBottom={false}
        borderRight={false}
        paddingLeft={3}
        paddingTop={1}
        paddingBottom={1}
        marginLeft={4}
      >
        <Box gap={1} height={1}>
          <Text bold color="blue">
            ❯
          </Text>
          <Text>
            {text}
            <Text color="blue">▌</Text>
          </Text>
        </Box>
        <Box marginTop={1} height={1}>
          <Found text={text} files={files} />
        </Box>
      </Box>
    </Box>
  )
}

export default Page
