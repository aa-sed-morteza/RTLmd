import { memo, useState } from 'react'
import type { FileNode, TreeNode } from '../lib/fs'

type Props = {
  tree: TreeNode[]
  rootName: string | null
  activePath: string | null
  supportsFs: boolean
  loading: boolean
  onOpenFolder: () => void
  onOpenFile: () => void
  onNewFile: () => void
  onSelectFile: (node: FileNode) => void
}

function SidebarBase({
  tree,
  rootName,
  activePath,
  supportsFs,
  loading,
  onOpenFolder,
  onOpenFile,
  onNewFile,
  onSelectFile,
}: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar__actions">
        {supportsFs && (
          <button className="btn btn--primary" onClick={onOpenFolder} title="باز کردن پوشه‌ی پروژه">
            <FolderIcon /> باز کردن پوشه
          </button>
        )}
        <div className="sidebar__actions-row">
          <button className="btn" onClick={onOpenFile} title="باز کردن یک فایل">
            <FileIcon /> فایل
          </button>
          <button className="btn" onClick={onNewFile} title="ساخت فایل تازه">
            <PlusIcon /> جدید
          </button>
        </div>
      </div>

      <div className="sidebar__tree">
        {rootName && <div className="sidebar__root">{rootName}</div>}
        {loading && <div className="sidebar__empty">در حال خواندن پوشه…</div>}
        {!loading && tree.length === 0 && (
          <div className="sidebar__empty">
            {supportsFs
              ? 'پوشه‌ای باز نشده است. برای مرور فایل‌های پروژه «باز کردن پوشه» را بزنید.'
              : 'مرورگر شما مرور پوشه را پشتیبانی نمی‌کند. از «فایل» برای باز کردن یک فایل استفاده کنید.'}
          </div>
        )}
        <ul className="tree">
          {tree.map((node) => (
            <TreeItem
              key={node.path}
              node={node}
              depth={0}
              activePath={activePath}
              onSelectFile={onSelectFile}
            />
          ))}
        </ul>
      </div>
    </aside>
  )
}

export const Sidebar = memo(SidebarBase)

function TreeItem({
  node,
  depth,
  activePath,
  onSelectFile,
}: {
  node: TreeNode
  depth: number
  activePath: string | null
  onSelectFile: (node: FileNode) => void
}) {
  const [open, setOpen] = useState(true)
  const pad = { paddingInlineStart: `${depth * 14 + 8}px` }

  if (node.type === 'dir') {
    return (
      <li>
        <button className="tree__row tree__dir" style={pad} onClick={() => setOpen((o) => !o)}>
          <span className={`tree__chevron ${open ? 'is-open' : ''}`}>
            <ChevronIcon />
          </span>
          <FolderIcon />
          <span className="tree__label">{node.name}</span>
        </button>
        {open && (
          <ul className="tree">
            {node.children.map((child) => (
              <TreeItem
                key={child.path}
                node={child}
                depth={depth + 1}
                activePath={activePath}
                onSelectFile={onSelectFile}
              />
            ))}
          </ul>
        )}
      </li>
    )
  }

  const active = node.path === activePath
  return (
    <li>
      <button
        className={`tree__row tree__file ${active ? 'is-active' : ''}`}
        style={pad}
        onClick={() => onSelectFile(node)}
        title={node.path}
      >
        <MdIcon />
        <span className="tree__label">{node.name}</span>
      </button>
    </li>
  )
}

/* --- inline icons (no external assets) --- */
function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2h9A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" />
    </svg>
  )
}
function FileIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
    </svg>
  )
}
function MdIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="6" width="18" height="12" rx="1.5" />
      <path d="M6 15v-6l2.2 2.4L10.4 9v6M15 9v5m0 0-2-2m2 2 2-2" />
    </svg>
  )
}
function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}
function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}
