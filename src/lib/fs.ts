// File access layer.
//
// Primary path uses the File System Access API (Chrome/Edge desktop): open a
// whole project folder, browse a tree, and save edits back in place.
//
// Fallback path (Firefox/Safari and anywhere the API is missing): open a single
// file via <input type=file> and save by downloading a fresh .md.

export type FileNode = {
  type: 'file'
  name: string
  path: string
  handle: FileSystemFileHandle
}

export type DirNode = {
  type: 'dir'
  name: string
  path: string
  handle: FileSystemDirectoryHandle
  children: TreeNode[]
}

export type TreeNode = FileNode | DirNode

const MD_EXT = /\.(md|markdown|mdx)$/i

// Directories we never descend into when scanning a project.
const IGNORE_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.nuxt',
  'dist',
  'build',
  'out',
  'coverage',
  '.cache',
  '.turbo',
  '.vercel',
  'vendor',
])

export function supportsFsAccess(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

export function isMarkdown(name: string): boolean {
  return MD_EXT.test(name)
}

export async function pickDirectory(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await window.showDirectoryPicker({ mode: 'readwrite' })
  } catch (err) {
    // User dismissed the picker.
    if (err instanceof DOMException && err.name === 'AbortError') return null
    throw err
  }
}

export async function pickFile(): Promise<FileSystemFileHandle | null> {
  try {
    const [handle] = await window.showOpenFilePicker({
      types: [
        {
          description: 'Markdown',
          accept: { 'text/markdown': ['.md', '.markdown', '.mdx'] },
        },
      ],
      multiple: false,
    })
    return handle ?? null
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null
    throw err
  }
}

/** Recursively scan a directory, keeping only markdown files and folders that contain them. */
export async function buildTree(
  dir: FileSystemDirectoryHandle,
  path = '',
): Promise<TreeNode[]> {
  const nodes: TreeNode[] = []

  // `entries()` is an async iterator of [name, handle].
  for await (const [name, handle] of (dir as unknown as {
    entries(): AsyncIterableIterator<[string, FileSystemHandle]>
  }).entries()) {
    if (name.startsWith('.')) continue
    const childPath = path ? `${path}/${name}` : name

    if (handle.kind === 'directory') {
      if (IGNORE_DIRS.has(name)) continue
      const children = await buildTree(handle as FileSystemDirectoryHandle, childPath)
      if (children.length) {
        nodes.push({
          type: 'dir',
          name,
          path: childPath,
          handle: handle as FileSystemDirectoryHandle,
          children,
        })
      }
    } else if (MD_EXT.test(name)) {
      nodes.push({
        type: 'file',
        name,
        path: childPath,
        handle: handle as FileSystemFileHandle,
      })
    }
  }

  nodes.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1
    return a.name.localeCompare(b.name, 'fa')
  })
  return nodes
}

export async function readFile(handle: FileSystemFileHandle): Promise<string> {
  const file = await handle.getFile()
  return await file.text()
}

/** Ensure we hold write permission for a handle, prompting once if needed. */
async function ensureWritePermission(handle: FileSystemFileHandle): Promise<boolean> {
  const h = handle as unknown as {
    queryPermission?: (d: { mode: string }) => Promise<PermissionState>
    requestPermission?: (d: { mode: string }) => Promise<PermissionState>
  }
  if (!h.queryPermission || !h.requestPermission) return true
  const opts = { mode: 'readwrite' }
  if ((await h.queryPermission(opts)) === 'granted') return true
  return (await h.requestPermission(opts)) === 'granted'
}

export async function writeFile(
  handle: FileSystemFileHandle,
  content: string,
): Promise<void> {
  if (!(await ensureWritePermission(handle))) {
    throw new Error('اجازه‌ی نوشتن روی فایل داده نشد.')
  }
  const writable = await handle.createWritable()
  await writable.write(content)
  await writable.close()
}

// ---- Fallbacks for browsers without the File System Access API ----

export function pickFileFallback(): Promise<{ name: string; content: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.md,.markdown,.mdx,text/markdown'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return resolve(null)
      resolve({ name: file.name, content: await file.text() })
    }
    input.click()
  })
}

export function downloadFile(name: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name.endsWith('.md') || MD_EXT.test(name) ? name : `${name}.md`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
