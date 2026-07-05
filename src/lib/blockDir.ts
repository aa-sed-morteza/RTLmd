// Per-block text direction, Word-style.
//
// Every top-level block renders with `dir="auto"` so the browser picks its
// direction from the block's own content (a Persian paragraph goes RTL, an
// English one LTR — even when mixed in the same document). When the user picks
// a direction manually from the ribbon, that block is *locked*: we store a node
// decoration carrying an explicit `dir`, and auto-detection no longer touches
// it ("after the user chooses, don't change it").
//
// Nothing here is persisted to the markdown — the output stays standard `.md`.
// On reload, blocks fall back to automatic detection.

import { $prose } from '@milkdown/kit/utils'
import { Plugin, PluginKey } from '@milkdown/kit/prose/state'
import type { EditorState, Transaction } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { detectDir, type Dir } from './rtl'

export const blockDirKey = new PluginKey<DecorationSet>('RTLMD_BLOCK_DIR')

/** Meta payload dispatched to set/clear a manual direction over a range. */
export type BlockDirMeta = { from: number; to: number; dir: Dir | 'auto' }

// Top-level blocks whose direction we manage. Code blocks are intentionally
// excluded — they're always LTR (handled in CSS).
const DIR_BLOCKS = new Set([
  'paragraph',
  'heading',
  'blockquote',
  'bullet_list',
  'ordered_list',
  'table',
])

function isDirBlock(node: ProseNode): boolean {
  return DIR_BLOCKS.has(node.type.name)
}

/** Manual decorations carry `manualDir` in their spec so we can read them back. */
function manualDeco(from: number, to: number, dir: Dir): Decoration {
  return Decoration.node(from, to, { dir }, { manualDir: dir })
}

/** The manually-locked decoration covering the block that starts at `from`, if any. */
function lockedAt(set: DecorationSet, from: number, to: number): Decoration | undefined {
  return set.find(from, to).find((d) => d.from === from && d.spec?.manualDir)
}

/**
 * Resolve the direction of the block containing the selection head, and whether
 * it was set manually. Used to light up the ribbon's direction buttons.
 */
export function getBlockDirAt(state: EditorState): { dir: Dir; locked: boolean } {
  const $from = state.selection.$from
  if ($from.depth < 1) return { dir: 'rtl', locked: false }
  const from = $from.before(1)
  const node = $from.node(1)
  const set = blockDirKey.getState(state)
  const deco = set && lockedAt(set, from, from + node.nodeSize)
  if (deco) return { dir: deco.spec.manualDir as Dir, locked: true }
  return { dir: detectDir(node.textContent), locked: false }
}

export const blockDir = $prose(
  () =>
    new Plugin<DecorationSet>({
      key: blockDirKey,
      state: {
        init: () => DecorationSet.empty,
        apply(tr: Transaction, set: DecorationSet) {
          // Follow edits so a locked block keeps its direction as text changes.
          let next = set.map(tr.mapping, tr.doc)
          const meta = tr.getMeta(blockDirKey) as BlockDirMeta | undefined
          if (!meta) return next

          // Clear any existing locks overlapping the range first.
          const stale = next.find(meta.from, meta.to).filter((d) => d.spec?.manualDir)
          if (stale.length) next = next.remove(stale)
          if (meta.dir === 'auto') return next // reverting to automatic

          // Lock each top-level block overlapping the range.
          const decos: Decoration[] = []
          tr.doc.forEach((node, offset) => {
            const from = offset
            const to = offset + node.nodeSize
            if (from < meta.to && to > meta.from && isDirBlock(node)) {
              decos.push(manualDeco(from, to, meta.dir as Dir))
            }
          })
          return next.add(tr.doc, decos)
        },
      },
      props: {
        decorations(state) {
          const locks = blockDirKey.getState(state) ?? DecorationSet.empty
          const decos: Decoration[] = locks.find()
          state.doc.forEach((node, offset) => {
            if (!isDirBlock(node)) return
            const from = offset
            const to = offset + node.nodeSize
            if (!lockedAt(locks, from, to)) {
              decos.push(Decoration.node(from, to, { dir: 'auto' }))
            }
          })
          return DecorationSet.create(state.doc, decos)
        },
      },
    }),
)
