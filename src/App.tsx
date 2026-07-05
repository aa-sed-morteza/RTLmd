import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Editor, type EditorApi } from './components/Editor'
import { Sidebar } from './components/Sidebar'
import { Toolbar, type ExportKind } from './components/Toolbar'
import { FormatToolbar } from './components/FormatToolbar'
import { TableToolbar } from './components/TableToolbar'
import { buildHtmlDocument, downloadHtml, printHtml } from './lib/exportDoc'
import { useTheme } from './lib/useTheme'
import { detectDir, type Dir } from './lib/rtl'
import { createCommands } from './lib/editorCommands'
import { createTableCommands } from './lib/tableCommands'
import { EMPTY_ACTIVE, type ActiveState } from './lib/active'
import {
  buildTree,
  downloadFile,
  pickDirectory,
  pickFile,
  pickFileFallback,
  readFile,
  supportsFsAccess,
  writeFile,
  type FileNode,
  type TreeNode,
} from './lib/fs'

type ActiveFile = {
  name: string
  path: string
  handle: FileSystemFileHandle | null // null => fallback (download on save)
}

const HAS_FS = supportsFsAccess()

export default function App() {
  const [theme, toggleTheme] = useTheme()

  const [tree, setTree] = useState<TreeNode[]>([])
  const [rootName, setRootName] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)

  const [active, setActive] = useState<ActiveFile | null>(null)
  const [content, setContent] = useState('') // loaded-from-disk content (editor seed)
  const [openId, setOpenId] = useState(0) // bumped per open → remounts editor
  const [dir, setDir] = useState<Dir>('rtl')
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const [showSource, setShowSource] = useState(false)
  const [sourceText, setSourceText] = useState('')
  const [activeFmt, setActiveFmt] = useState<ActiveState>(EMPTY_ACTIVE)
  const [tableEl, setTableEl] = useState<HTMLElement | null>(null)

  const editorApi = useRef<EditorApi | null>(null)
  const commands = useMemo(() => createCommands(() => editorApi.current), [])
  const tableElRef = useRef<HTMLElement | null>(null)
  const tableCommands = useMemo(
    () =>
      createTableCommands(
        () => editorApi.current,
        () => {
          // use the table's *resolved* direction (dir="auto" per block)
          const el = tableElRef.current
          return el && getComputedStyle(el).direction === 'ltr' ? 'ltr' : 'rtl'
        },
      ),
    [],
  )
  const dirHandleRef = useRef<FileSystemDirectoryHandle | null>(null)
  const currentMd = useRef('') // latest markdown from the editor
  const baseline = useRef('') // normalized content considered "saved"
  const showSourceRef = useRef(showSource)
  showSourceRef.current = showSource

  const flash = useCallback((msg: string) => {
    setStatus(msg)
    window.setTimeout(() => setStatus((s) => (s === msg ? null : s)), 2500)
  }, [])

  // ---- opening files ----

  const confirmDiscard = useCallback(() => {
    if (!dirty) return true
    return window.confirm('تغییرات ذخیره‌نشده دارید. بدون ذخیره ادامه می‌دهید؟')
  }, [dirty])

  const load = useCallback(
    (file: ActiveFile, text: string) => {
      setActive(file)
      setContent(text)
      currentMd.current = text
      baseline.current = text
      setDir(detectDir(text))
      setDirty(false)
      setSourceText(text)
      setActiveFmt(EMPTY_ACTIVE)
      tableElRef.current = null
      setTableEl(null)
      setOpenId((n) => n + 1)
    },
    [],
  )

  const openFolder = useCallback(async () => {
    const dirHandle = await pickDirectory()
    if (!dirHandle) return
    setScanning(true)
    try {
      const nodes = await buildTree(dirHandle)
      dirHandleRef.current = dirHandle
      setTree(nodes)
      setRootName(dirHandle.name)
      if (nodes.length === 0) flash('در این پوشه فایل مارک‌داونی پیدا نشد.')
    } catch (err) {
      console.error(err)
      flash('خطا در خواندن پوشه.')
    } finally {
      setScanning(false)
    }
  }, [flash])

  const openFile = useCallback(async () => {
    if (!confirmDiscard()) return
    try {
      if (HAS_FS) {
        const handle = await pickFile()
        if (!handle) return
        const text = await readFile(handle)
        load({ name: handle.name, path: `~/${handle.name}`, handle }, text)
      } else {
        const picked = await pickFileFallback()
        if (!picked) return
        load({ name: picked.name, path: `~/${picked.name}`, handle: null }, picked.content)
      }
    } catch (err) {
      console.error(err)
      flash('خطا در باز کردن فایل.')
    }
  }, [confirmDiscard, load, flash])

  const selectTreeFile = useCallback(
    async (node: FileNode) => {
      if (node.path === active?.path && !dirty) return
      if (!confirmDiscard()) return
      try {
        const text = await readFile(node.handle)
        load({ name: node.name, path: node.path, handle: node.handle }, text)
      } catch (err) {
        console.error(err)
        flash('خطا در باز کردن فایل.')
      }
    },
    [active, dirty, confirmDiscard, load, flash],
  )

  const newFile = useCallback(() => {
    if (!confirmDiscard()) return
    load({ name: 'بدون‌عنوان.md', path: `untitled-${Date.now()}`, handle: null }, '')
  }, [confirmDiscard, load])

  // ---- editor callbacks ----

  const onReady = useCallback((initialMarkdown: string) => {
    baseline.current = initialMarkdown
    currentMd.current = initialMarkdown
  }, [])

  const onChange = useCallback((md: string) => {
    currentMd.current = md
    setDirty(md !== baseline.current)
    if (showSourceRef.current) setSourceText(md)
  }, [])

  const onActive = useCallback((a: ActiveState) => setActiveFmt(a), [])

  const onTable = useCallback((el: HTMLElement | null) => {
    tableElRef.current = el
    setTableEl(el)
  }, [])

  // ---- saving ----

  const save = useCallback(async () => {
    if (!active) return
    const text = editorApi.current?.getMarkdown() ?? currentMd.current
    try {
      if (active.handle) {
        await writeFile(active.handle, text)
        flash('ذخیره شد ✓')
      } else {
        downloadFile(active.name, text)
        flash('فایل دانلود شد ✓')
      }
      baseline.current = text
      currentMd.current = text
      setDirty(false)
    } catch (err) {
      console.error(err)
      flash(err instanceof Error ? err.message : 'خطا در ذخیره‌ی فایل.')
    }
  }, [active, flash])

  // ---- export (PDF via print, or standalone HTML) ----

  const handleExport = useCallback(
    (kind: ExportKind) => {
      if (!active) return
      const bodyHtml = editorApi.current?.getHTML() ?? ''
      const title = active.name.replace(/\.(md|markdown|mdx)$/i, '') || 'سند'
      const html = buildHtmlDocument(title, bodyHtml, dir)
      if (kind === 'html') {
        downloadHtml(active.name, html)
        flash('خروجی HTML آماده شد ✓')
      } else {
        printHtml(html)
      }
    },
    [active, dir, flash],
  )

  // ---- rename (document title) ----

  const renameActive = useCallback(
    async (rawName: string) => {
      if (!active) return
      let name = rawName.trim()
      if (!name) return
      if (!/\.(md|markdown|mdx)$/i.test(name)) name += '.md'
      if (name === active.name) return

      const replaceBase = (path: string) => {
        const i = path.lastIndexOf('/')
        return i === -1 ? name : `${path.slice(0, i + 1)}${name}`
      }

      const handle = active.handle as
        | (FileSystemFileHandle & { move?: (name: string) => Promise<void> })
        | null

      // Rename on disk when the browser supports FileSystemFileHandle.move().
      if (handle && typeof handle.move === 'function') {
        try {
          await handle.move(name)
          setActive({ ...active, name, path: replaceBase(active.path) })
          if (dirHandleRef.current) {
            try {
              setTree(await buildTree(dirHandleRef.current))
            } catch {
              /* tree refresh is best-effort */
            }
          }
          flash('نام سند تغییر کرد ✓')
          return
        } catch (err) {
          console.error(err)
          flash('تغییر نام روی دیسک ممکن نشد؛ نام برای ذخیره اعمال شد.')
        }
      }

      // New/unsaved file, or move() unsupported: update the label. It becomes the
      // download / save-as name.
      setActive({ ...active, name })
    },
    [active, flash],
  )

  // ---- global handlers: Ctrl/Cmd+S and unsaved-changes guard ----

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (active && dirty) void save()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, dirty, save])

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  useEffect(() => {
    document.title = active
      ? `${active.name}${dirty ? ' •' : ''} — RTLmd`
      : 'RTLmd — ویرایشگر مارک‌داون راست‌چین'
  }, [active, dirty])

  const toggleSource = () => {
    setSourceText(currentMd.current)
    setShowSource((s) => !s)
  }

  return (
    <div className="app">
      <Toolbar
        fileName={active?.name ?? null}
        dirty={dirty}
        canSave={!!active}
        theme={theme}
        showSource={showSource}
        onSave={save}
        onRename={renameActive}
        onExport={handleExport}
        onToggleTheme={toggleTheme}
        onToggleSource={toggleSource}
      />

      {active && <FormatToolbar cmd={commands} active={activeFmt} />}

      <div className="app__body">
        <Sidebar
          tree={tree}
          rootName={rootName}
          activePath={active?.path ?? null}
          supportsFs={HAS_FS}
          loading={scanning}
          onOpenFolder={openFolder}
          onOpenFile={openFile}
          onNewFile={newFile}
          onSelectFile={selectTreeFile}
        />

        <main className="workspace">
          {active ? (
            <div className={`workspace__panes ${showSource ? 'is-split' : ''}`}>
              <div className="workspace__editor">
                <Editor
                  key={openId}
                  initialValue={content}
                  dir={dir}
                  onChange={onChange}
                  onReady={onReady}
                  onActive={onActive}
                  onTable={onTable}
                  apiRef={editorApi}
                />
              </div>
              {showSource && (
                <div className="workspace__source" dir="ltr">
                  <div className="workspace__source-head">Markdown source</div>
                  <textarea className="source-view" value={sourceText} readOnly spellCheck={false} />
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              hasFs={HAS_FS}
              onOpenFolder={openFolder}
              onOpenFile={openFile}
              onNewFile={newFile}
            />
          )}
        </main>
      </div>

      {active && tableEl && <TableToolbar tableEl={tableEl} cmd={tableCommands} />}

      {status && <div className="toast">{status}</div>}
    </div>
  )
}

function EmptyState({
  hasFs,
  onOpenFolder,
  onOpenFile,
  onNewFile,
}: {
  hasFs: boolean
  onOpenFolder: () => void
  onOpenFile: () => void
  onNewFile: () => void
}) {
  return (
    <div className="empty">
      <div className="empty__card">
        <div className="empty__logo">RTL<span>md</span></div>
        <h1>ویرایشگر راست‌چین مارک‌داون</h1>
        <p>
          فایل‌های <code>.md</code> پروژه را مثل یک سند معمولی ویرایش کنید — بدون به‌هم‌ریختگی،
          با جدول و تصویر و کد درست — و در فرمت استاندارد مارک‌داون ذخیره کنید.
        </p>
        <div className="empty__actions">
          {hasFs && (
            <button className="btn btn--primary btn--lg" onClick={onOpenFolder}>
              باز کردن پوشه‌ی پروژه
            </button>
          )}
          <button className="btn btn--lg" onClick={onOpenFile}>
            باز کردن یک فایل
          </button>
          <button className="btn btn--lg" onClick={onNewFile}>
            فایل تازه
          </button>
        </div>
        {!hasFs && (
          <p className="empty__note">
            مرورگر شما «باز کردن پوشه» را پشتیبانی نمی‌کند؛ برای این قابلیت از Chrome یا Edge
            دسکتاپ استفاده کنید. باز کردن و ذخیره‌ی فایل تکی همه‌جا کار می‌کند.
          </p>
        )}
      </div>
    </div>
  )
}
