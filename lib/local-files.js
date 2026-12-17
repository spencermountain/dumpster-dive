import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

const isDump = (name) => /\.xml(\.bz2)?$/.test(name)

// the dump files at a path: the file itself, or every dump in the folder, in order
const localFiles = async function (path) {
  const info = await stat(path)
  if (!info.isDirectory()) {
    return [path]
  }
  const names = await readdir(path)
  return names.filter(isDump).sort().map((name) => join(path, name))
}

export default localFiles
