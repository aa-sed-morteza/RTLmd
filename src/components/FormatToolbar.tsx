import type { EditorCommands } from '../lib/editorCommands'
import type { ActiveState } from '../lib/active'

type Props = {
  cmd: EditorCommands
  active: ActiveState
}

export function FormatToolbar({ cmd, active }: Props) {
  const paragraphActive =
    !active.h1 && !active.h2 && !active.h3 && !active.codeBlock && !active.blockquote

  const onLink = () => {
    const href = window.prompt('نشانی لینک (URL):', 'https://')
    if (href) cmd.link(href.trim())
  }
  const onImage = () => {
    const src = window.prompt('نشانی تصویر (URL):', 'https://')
    if (!src) return
    const alt = window.prompt('متن جایگزین تصویر (alt):', '') ?? ''
    cmd.image(src.trim(), alt.trim())
  }

  return (
    <div className="ribbon" dir="rtl">
      {/* history */}
      <div className="ribbon__group">
        <Btn title="واگرد (Ctrl/⌘+Z)" onClick={cmd.undo}>
          <UndoIcon />
        </Btn>
        <Btn title="ازنو (Ctrl/⌘+Shift+Z)" onClick={cmd.redo}>
          <RedoIcon />
        </Btn>
      </div>

      <Sep />

      {/* block type */}
      <div className="ribbon__group">
        <Btn title="متن معمولی" active={paragraphActive} onClick={cmd.paragraph}>
          <span className="ribbon__txt">متن</span>
        </Btn>
        <Btn title="سرتیتر ۱" active={active.h1} onClick={() => cmd.heading(1)}>
          <span className="ribbon__txt">H1</span>
        </Btn>
        <Btn title="سرتیتر ۲" active={active.h2} onClick={() => cmd.heading(2)}>
          <span className="ribbon__txt">H2</span>
        </Btn>
        <Btn title="سرتیتر ۳" active={active.h3} onClick={() => cmd.heading(3)}>
          <span className="ribbon__txt">H3</span>
        </Btn>
      </div>

      <Sep />

      {/* marks */}
      <div className="ribbon__group">
        <Btn title="ضخیم (Ctrl/⌘+B)" active={active.bold} onClick={cmd.bold}>
          <span className="ribbon__txt" style={{ fontWeight: 800 }}>B</span>
        </Btn>
        <Btn title="کج (Ctrl/⌘+I)" active={active.italic} onClick={cmd.italic}>
          <span className="ribbon__txt" style={{ fontStyle: 'italic', fontFamily: 'Georgia, serif' }}>I</span>
        </Btn>
        <Btn title="خط‌خورده" active={active.strike} onClick={cmd.strike}>
          <span className="ribbon__txt" style={{ textDecoration: 'line-through' }}>S</span>
        </Btn>
        <Btn title="کد درون‌خطی" active={active.code} onClick={cmd.inlineCode}>
          <CodeInlineIcon />
        </Btn>
        <Btn title="لینک" active={active.link} onClick={onLink}>
          <LinkIcon />
        </Btn>
      </div>

      <Sep />

      {/* lists + indentation */}
      <div className="ribbon__group">
        <Btn title="فهرست نقطه‌ای" active={active.bulletList} onClick={cmd.bulletList}>
          <BulletIcon />
        </Btn>
        <Btn title="فهرست شماره‌دار" active={active.orderedList} onClick={cmd.orderedList}>
          <OrderedIcon />
        </Btn>
        <Btn title="تو رفتن (Tab)" onClick={cmd.indent}>
          <IndentIcon />
        </Btn>
        <Btn title="بیرون آمدن (Shift+Tab)" onClick={cmd.outdent}>
          <OutdentIcon />
        </Btn>
      </div>

      <Sep />

      {/* paragraph direction (Word-style) — automatic until the user picks one */}
      <div className="ribbon__group">
        <Btn
          title="راست‌چین کردن بند"
          active={active.dirLocked && active.dir === 'rtl'}
          onClick={cmd.rtl}
        >
          <RtlIcon />
        </Btn>
        <Btn
          title="چپ‌چین کردن بند"
          active={active.dirLocked && active.dir === 'ltr'}
          onClick={cmd.ltr}
        >
          <LtrIcon />
        </Btn>
        <Btn
          title="جهت خودکار (بر اساس متن)"
          active={!active.dirLocked}
          onClick={cmd.autoDir}
        >
          <AutoDirIcon />
        </Btn>
      </div>

      <Sep />

      {/* blocks + inserts */}
      <div className="ribbon__group">
        <Btn title="نقل‌قول" active={active.blockquote} onClick={cmd.blockquote}>
          <QuoteIcon />
        </Btn>
        <Btn title="بلوک کد" active={active.codeBlock} onClick={cmd.codeBlock}>
          <CodeBlockIcon />
        </Btn>
        <Btn title="درج جدول" onClick={cmd.table}>
          <TableIcon />
        </Btn>
        <Btn title="درج تصویر" onClick={onImage}>
          <ImageIcon />
        </Btn>
        <Btn title="خط جداکننده" onClick={cmd.hr}>
          <HrIcon />
        </Btn>
      </div>
    </div>
  )
}

function Btn({
  title,
  active,
  onClick,
  children,
}: {
  title: string
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className={`ribbon__btn ${active ? 'is-active' : ''}`}
      title={title}
      aria-label={title}
      aria-pressed={active}
      // keep the editor selection while clicking the ribbon
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function Sep() {
  return <div className="ribbon__sep" aria-hidden />
}

/* ---- icons ---- */
const s = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

function UndoIcon() {
  return (
    <svg {...s}>
      <path d="M9 7 4 12l5 5" />
      <path d="M4 12h11a5 5 0 0 1 0 10h-1" />
    </svg>
  )
}
function RedoIcon() {
  return (
    <svg {...s}>
      <path d="M15 7l5 5-5 5" />
      <path d="M20 12H9a5 5 0 0 0 0 10h1" />
    </svg>
  )
}
function CodeInlineIcon() {
  return (
    <svg {...s}>
      <path d="M8 8l-4 4 4 4M16 8l4 4-4 4" />
    </svg>
  )
}
function LinkIcon() {
  return (
    <svg {...s}>
      <path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" />
      <path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" />
    </svg>
  )
}
function BulletIcon() {
  return (
    <svg {...s}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  )
}
function OrderedIcon() {
  return (
    <svg {...s}>
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="M4 5.5 5 5v3M3.6 18.4c0-1 1.6-1 1.6 0 0 .7-1.6 1-1.6 2h1.8" strokeWidth="1.4" />
    </svg>
  )
}
function IndentIcon() {
  return (
    <svg {...s}>
      <path d="M4 6h16M10 12h10M10 18h10M4 10v4l3-2z" />
    </svg>
  )
}
function OutdentIcon() {
  return (
    <svg {...s}>
      <path d="M4 6h16M10 12h10M10 18h10M7 10v4l-3-2z" />
    </svg>
  )
}
function QuoteIcon() {
  return (
    <svg {...s}>
      <path d="M6 7h5v5c0 2-1 3-3 4M13 7h5v5c0 2-1 3-3 4" />
    </svg>
  )
}
function CodeBlockIcon() {
  return (
    <svg {...s}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M9 10l-2 2 2 2M15 10l2 2-2 2" />
    </svg>
  )
}
function TableIcon() {
  return (
    <svg {...s}>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 10h18M3 15h18M9 4v16M15 4v16" />
    </svg>
  )
}
function ImageIcon() {
  return (
    <svg {...s}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 16l-5-5-7 7" />
    </svg>
  )
}
function HrIcon() {
  return (
    <svg {...s}>
      <path d="M4 12h16" strokeWidth="2" />
    </svg>
  )
}
/* Right-aligned lines + a leftward arrow: "make this paragraph RTL". */
function RtlIcon() {
  return (
    <svg {...s}>
      <path d="M20 6H4M20 10h-8M20 14h-6M20 18h-9" />
      <path d="M8 21l-3-3 3-3" strokeWidth="1.5" />
      <path d="M5 18h6" strokeWidth="1.5" />
    </svg>
  )
}
/* Left-aligned lines + a rightward arrow: "make this paragraph LTR". */
function LtrIcon() {
  return (
    <svg {...s}>
      <path d="M4 6h16M4 10h8M4 14h6M4 18h9" />
      <path d="M16 21l3-3-3-3" strokeWidth="1.5" />
      <path d="M13 18h6" strokeWidth="1.5" />
    </svg>
  )
}
/* Two opposing arrows: automatic direction. */
function AutoDirIcon() {
  return (
    <svg {...s}>
      <path d="M4 6h16M4 11h16" />
      <path d="M8 15l-3 3 3 3M5 18h7" strokeWidth="1.5" />
      <path d="M16 15l3 3-3 3M19 18h-7" strokeWidth="1.5" />
    </svg>
  )
}
