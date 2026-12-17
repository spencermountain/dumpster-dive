import { readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const isDump = (name) => /\.xml(\.bz2)?$/.test(name)

// '~/x' → '/Users/me/x', and 'a\ b' (a path dragged into the terminal) → 'a b'
const cleanPath = (text) => text.trim().replace(/\\ /g, ' ').replace(/^~(?=\/|$)/, homedir())

// the dump files at a path, as [{ path, size }]: the file itself, or every dump in the folder
// null when there is nothing there
const lookAt = function (path) {
  try {
    const stats = statSync(path)
    if (!stats.isDirectory()) {
      return [{ path, size: stats.size }]
    }
    return readdirSync(path)
      .filter(isDump)
      .sort()
      .map((name) => {
        const file = join(path, name)
        return { path: file, size: statSync(file).size }
      })
  } catch {
    return null
  }
}

export { cleanPath, lookAt }
