import { editorViewCtx } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { getBlockDirAt } from './blockDir'
import type { Dir } from './rtl'

// Which formatting is active at the current selection — drives the ribbon's
// highlighted (pressed) buttons.
export type ActiveState = {
  bold: boolean
  italic: boolean
  strike: boolean
  code: boolean
  link: boolean
  h1: boolean
  h2: boolean
  h3: boolean
  bulletList: boolean
  orderedList: boolean
  blockquote: boolean
  codeBlock: boolean
  /** Resolved direction of the block at the cursor (auto-detected or locked). */
  dir: Dir
  /** True when the user set this block's direction manually. */
  dirLocked: boolean
}

export const EMPTY_ACTIVE: ActiveState = {
  bold: false,
  italic: false,
  strike: false,
  code: false,
  link: false,
  h1: false,
  h2: false,
  h3: false,
  bulletList: false,
  orderedList: false,
  blockquote: false,
  codeBlock: false,
  dir: 'rtl',
  dirLocked: false,
}

export function computeActive(ctx: Ctx): ActiveState {
  const view = ctx.get(editorViewCtx)
  const { state } = view
  const { schema, selection, doc, storedMarks } = state

  const markActive = (name: string): boolean => {
    const type = schema.marks[name]
    if (!type) return false
    if (selection.empty) {
      const marks = storedMarks || selection.$from.marks()
      return !!type.isInSet(marks)
    }
    return doc.rangeHasMark(selection.from, selection.to, type)
  }

  const out = { ...EMPTY_ACTIVE }
  out.bold = markActive('strong')
  out.italic = markActive('emphasis')
  out.strike = markActive('strike_through')
  out.code = markActive('inlineCode')
  out.link = markActive('link')

  // Walk the ancestor chain of the selection head.
  const $from = selection.$from
  for (let d = $from.depth; d >= 1; d--) {
    const node = $from.node(d)
    switch (node.type.name) {
      case 'heading': {
        const level = Number(node.attrs.level) || 1
        if (level === 1) out.h1 = true
        else if (level === 2) out.h2 = true
        else if (level === 3) out.h3 = true
        break
      }
      case 'bullet_list':
        out.bulletList = true
        break
      case 'ordered_list':
        out.orderedList = true
        break
      case 'blockquote':
        out.blockquote = true
        break
      case 'code_block':
        out.codeBlock = true
        break
      default:
        break
    }
  }

  const block = getBlockDirAt(state)
  out.dir = block.dir
  out.dirLocked = block.locked

  return out
}
