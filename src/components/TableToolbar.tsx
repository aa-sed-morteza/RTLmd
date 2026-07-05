import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TableCommands } from '../lib/tableCommands'

type Props = {
  /** The DOM element of the table the cursor is in. */
  tableEl: HTMLElement
  cmd: TableCommands
}

/**
 * A floating, Numbers/Excel-like context toolbar pinned just above the active
 * table. Every operation runs a canonical prosemirror-tables command, so
 * add/remove row & column are reliable and well-defined.
 */
export function TableToolbar({ tableEl, cmd }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    const place = () => {
      const bar = ref.current
      if (!bar) return
      const r = tableEl.getBoundingClientRect()
      const bw = bar.offsetWidth
      const bh = bar.offsetHeight
      let left = r.left + r.width / 2 - bw / 2
      left = Math.max(8, Math.min(left, window.innerWidth - bw - 8))
      // above the table by default; drop below if it would collide with the ribbon
      let top = r.top - bh - 10
      if (top < 108) top = r.bottom + 10
      setPos({ top, left })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    const ro = new ResizeObserver(place)
    ro.observe(tableEl)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      ro.disconnect()
    }
  }, [tableEl])

  return createPortal(
    <div
      ref={ref}
      className="table-toolbar"
      dir="rtl"
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, visibility: pos ? 'visible' : 'hidden' }}
      onMouseDown={(e) => e.preventDefault()} // keep the editor selection
      role="toolbar"
      aria-label="ابزار جدول"
    >
      <div className="table-toolbar__group">
        <TBtn title="درج سطر بالا" onClick={cmd.addRowAbove}><RowAbove /></TBtn>
        <TBtn title="درج سطر پایین" onClick={cmd.addRowBelow}><RowBelow /></TBtn>
        <TBtn title="حذف سطر" danger onClick={cmd.deleteRow}><RowDel /></TBtn>
      </div>

      <span className="table-toolbar__sep" />

      <div className="table-toolbar__group">
        <TBtn title="درج ستون سمت راست" onClick={cmd.addColRight}><ColRight /></TBtn>
        <TBtn title="درج ستون سمت چپ" onClick={cmd.addColLeft}><ColLeft /></TBtn>
        <TBtn title="حذف ستون" danger onClick={cmd.deleteColumn}><ColDel /></TBtn>
      </div>

      <span className="table-toolbar__sep" />

      <div className="table-toolbar__group">
        <TBtn title="ترازِ راست" onClick={cmd.alignRight}><AlignRight /></TBtn>
        <TBtn title="ترازِ وسط" onClick={cmd.alignCenter}><AlignCenter /></TBtn>
        <TBtn title="ترازِ چپ" onClick={cmd.alignLeft}><AlignLeft /></TBtn>
      </div>

      <span className="table-toolbar__sep" />

      <div className="table-toolbar__group">
        <TBtn title="حذف کل جدول" danger onClick={cmd.deleteTable}><TableDel /></TBtn>
      </div>
    </div>,
    document.body,
  )
}

function TBtn({
  title,
  danger,
  onClick,
  children,
}: {
  title: string
  danger?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className={`table-toolbar__btn ${danger ? 'is-danger' : ''}`}
      title={title}
      aria-label={title}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/* ---- icons (18px) ---- */
const p = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const grid = () => (
  <>
    <rect x="3" y="4" width="18" height="16" rx="1.5" />
    <path d="M3 10h18M3 15h18M9 4v16M15 4v16" />
  </>
)

function RowAbove() {
  return <svg {...p}><rect x="3" y="10" width="18" height="10" rx="1.5" /><path d="M3 15h18M9 10v10M15 10v10" /><path d="M12 3v4M10 5h4" /></svg>
}
function RowBelow() {
  return <svg {...p}><rect x="3" y="4" width="18" height="10" rx="1.5" /><path d="M3 9h18M9 4v10M15 4v10" /><path d="M12 17v4M10 19h4" /></svg>
}
function RowDel() {
  return <svg {...p}><rect x="3" y="9" width="18" height="6" rx="1.5" /><path d="M9 9v6M15 9v6" /><path d="M9 20h6" /></svg>
}
function ColRight() {
  return <svg {...p}><rect x="3" y="3" width="10" height="18" rx="1.5" /><path d="M8 3v18M3 9h10M3 15h10" /><path d="M18 9v6M21 12h-6" transform="translate(-1 0)" /><path d="M20 12h1" /></svg>
}
function ColLeft() {
  return <svg {...p}><rect x="11" y="3" width="10" height="18" rx="1.5" /><path d="M16 3v18M11 9h10M11 15h10" /><path d="M6 12h-1M3 9v6M6 9v6" transform="translate(0 0)" /><path d="M4 12h2" /></svg>
}
function ColDel() {
  return <svg {...p}><rect x="9" y="3" width="6" height="18" rx="1.5" /><path d="M9 9h6M9 15h6" /><path d="M4 12h4" /></svg>
}
function AlignRight() {
  return <svg {...p}><path d="M21 6H3M21 12H9M21 18H6" /></svg>
}
function AlignCenter() {
  return <svg {...p}><path d="M21 6H3M18 12H6M20 18H4" /></svg>
}
function AlignLeft() {
  return <svg {...p}><path d="M3 6h18M3 12h12M3 18h15" /></svg>
}
function TableDel() {
  return <svg {...p}>{grid()}<path d="M14 14l6 6M20 14l-6 6" stroke="currentColor" strokeWidth="2" /></svg>
}
