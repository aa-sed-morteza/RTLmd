import { commandsCtx, editorViewCtx } from '@milkdown/kit/core'
import {
  createCodeBlockCommand,
  insertHrCommand,
  insertImageCommand,
  liftListItemCommand,
  sinkListItemCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleLinkCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInBlockquoteCommand,
  wrapInBulletListCommand,
  wrapInHeadingCommand,
  wrapInOrderedListCommand,
} from '@milkdown/kit/preset/commonmark'
import { insertTableCommand, toggleStrikethroughCommand } from '@milkdown/kit/preset/gfm'
import { redoCommand, undoCommand } from '@milkdown/kit/plugin/history'
import type { EditorApi } from '../components/Editor'
import { blockDirKey, type BlockDirMeta } from './blockDir'
import type { Dir } from './rtl'

// A Milkdown command exposes `.key`; payload type varies per command.
type AnyCommand = { key: unknown }

export type EditorCommands = ReturnType<typeof createCommands>

export function createCommands(getApi: () => EditorApi | null) {
  const run = (command: AnyCommand, payload?: unknown) => {
    const api = getApi()
    if (!api) return
    api.action((ctx) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ctx.get(commandsCtx).call(command.key as any, payload)
    })
    api.focus()
  }

  // Lock the block(s) touched by the selection to a direction, or 'auto' to
  // hand them back to automatic detection.
  const setBlockDir = (dir: Dir | 'auto') => {
    const api = getApi()
    if (!api) return
    api.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      const { state } = view
      const { $from, $to } = state.selection
      const from = $from.before(1)
      const to = $to.after(1)
      const meta: BlockDirMeta = { from, to, dir }
      view.dispatch(state.tr.setMeta(blockDirKey, meta))
    })
    api.focus()
    // A metadata-only transaction changes neither doc nor selection, so the
    // listeners that normally refresh the ribbon won't fire — nudge it manually.
    api.refreshActive()
  }

  return {
    undo: () => run(undoCommand),
    redo: () => run(redoCommand),

    // per-block direction (Word-style)
    rtl: () => setBlockDir('rtl'),
    ltr: () => setBlockDir('ltr'),
    autoDir: () => setBlockDir('auto'),

    // block types
    paragraph: () => run(turnIntoTextCommand),
    heading: (level: number) => run(wrapInHeadingCommand, level),
    blockquote: () => run(wrapInBlockquoteCommand),
    codeBlock: () => run(createCodeBlockCommand),

    // marks
    bold: () => run(toggleStrongCommand),
    italic: () => run(toggleEmphasisCommand),
    strike: () => run(toggleStrikethroughCommand),
    inlineCode: () => run(toggleInlineCodeCommand),

    // lists + indentation
    bulletList: () => run(wrapInBulletListCommand),
    orderedList: () => run(wrapInOrderedListCommand),
    indent: () => run(sinkListItemCommand),
    outdent: () => run(liftListItemCommand),

    // inserts
    hr: () => run(insertHrCommand),
    table: () => run(insertTableCommand),
    image: (src: string, alt = '') => run(insertImageCommand, { src, alt }),
    link: (href: string) => run(toggleLinkCommand, { href }),
  }
}
