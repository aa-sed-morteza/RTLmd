import { useEffect, useRef, useState } from 'react'
import type { Theme } from '../lib/useTheme'

export type ExportKind = 'pdf' | 'html'

type Props = {
  fileName: string | null
  dirty: boolean
  canSave: boolean
  theme: Theme
  showSource: boolean
  onSave: () => void
  onRename: (name: string) => void
  onExport: (kind: ExportKind) => void
  onToggleTheme: () => void
  onToggleSource: () => void
}

export function Toolbar({
  fileName,
  dirty,
  canSave,
  theme,
  showSource,
  onSave,
  onRename,
  onExport,
  onToggleTheme,
  onToggleSource,
}: Props) {
  return (
    <header className="toolbar">
      <div className="toolbar__brand">
        <span className="toolbar__logo">RTL<span>md</span></span>
      </div>

      <div className="toolbar__file">
        {fileName ? (
          <>
            <EditableTitle name={fileName} onRename={onRename} />
            {dirty && <span className="toolbar__dot" title="تغییرات ذخیره‌نشده" />}
          </>
        ) : (
          <span className="toolbar__filename toolbar__filename--muted">فایلی باز نیست</span>
        )}
      </div>

      <div className="toolbar__actions">
        <button
          className={`iconbtn ${showSource ? 'is-on' : ''}`}
          onClick={onToggleSource}
          title="نمایش سورس مارک‌داون"
        >
          <CodeIcon />
        </button>

        <ExportMenu disabled={!canSave} onExport={onExport} />

        <button
          className="iconbtn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'تم روشن' : 'تم تیره'}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>

        <button
          className="btn btn--primary toolbar__save"
          onClick={onSave}
          disabled={!canSave || !dirty}
          title="ذخیره (Ctrl/⌘+S)"
        >
          <SaveIcon /> ذخیره
        </button>
      </div>
    </header>
  )
}

/** "Export" dropdown → PDF (print dialog) or standalone HTML. */
function ExportMenu({
  disabled,
  onExport,
}: {
  disabled: boolean
  onExport: (kind: ExportKind) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  const pick = (kind: ExportKind) => {
    setOpen(false)
    onExport(kind)
  }

  return (
    <div className="menu" ref={ref}>
      <button
        className={`iconbtn ${open ? 'is-on' : ''}`}
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        title="خروجی گرفتن (PDF / HTML)"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <ExportIcon />
        <span className="iconbtn__text">خروجی</span>
      </button>
      {open && (
        <div className="menu__popup" role="menu">
          <button className="menu__item" role="menuitem" onClick={() => pick('pdf')}>
            خروجی PDF (چاپ)
          </button>
          <button className="menu__item" role="menuitem" onClick={() => pick('html')}>
            خروجی HTML
          </button>
        </div>
      )}
    </div>
  )
}

/** Click-to-rename document title shown in the toolbar. */
function EditableTitle({ name, onRename }: { name: string; onRename: (n: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editing) setDraft(name)
  }, [name, editing])

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      // select the base name, keep the extension unselected for quick edits
      const dot = draft.lastIndexOf('.')
      inputRef.current.setSelectionRange(0, dot > 0 ? dot : draft.length)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing])

  const commit = () => {
    setEditing(false)
    const v = draft.trim()
    if (v && v !== name) onRename(v)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="toolbar__title-input"
        value={draft}
        dir="auto"
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commit()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            setDraft(name)
            setEditing(false)
          }
        }}
      />
    )
  }

  return (
    <button
      className="toolbar__filename toolbar__filename--btn"
      title="برای تغییر نام سند کلیک کنید"
      onClick={() => setEditing(true)}
    >
      {name}
    </button>
  )
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M5 3h11l3 3v15H5z" />
      <path d="M8 3v5h7M8 21v-6h8v6" />
    </svg>
  )
}
function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    </svg>
  )
}
function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
    </svg>
  )
}
function ExportIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12" />
      <path d="M8 11l4 4 4-4" />
      <path d="M5 21h14" />
    </svg>
  )
}
function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13 5l-2 14" />
    </svg>
  )
}
