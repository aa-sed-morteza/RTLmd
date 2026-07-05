import { commandsCtx, editorViewCtx } from '@milkdown/kit/core'
import {
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  deleteColumn,
  deleteRow,
  deleteTable,
  isInTable,
} from '@milkdown/kit/prose/tables'
import type { Command, EditorState, Transaction } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { setAlignCommand } from '@milkdown/kit/preset/gfm'
import type { EditorApi } from '../components/Editor'
import type { Dir } from './rtl'

export type TableCommands = ReturnType<typeof createTableCommands>

/** True when the selection sits in the first (header) row of its table. */
function inHeaderRow(state: EditorState): boolean {
  const { $from } = state.selection
  for (let d = $from.depth; d >= 0; d--) {
    if ($from.node(d).type.name === 'table') return $from.index(d) === 0
  }
  return false
}

/**
 * Reliable, well-defined table operations backed by prosemirror-tables — the
 * canonical implementation used by ProseMirror itself. Column "right/left" is
 * mapped to before/after by text direction so buttons match what the user sees.
 */
export function createTableCommands(getApi: () => EditorApi | null, getDir: () => Dir) {
  const runPM = (cmd: Command) => {
    const api = getApi()
    if (!api) return
    api.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      if (!isInTable(view.state)) return
      cmd(view.state, view.dispatch as (tr: Transaction) => void, view as EditorView)
    })
    api.focus()
  }

  // Pick the command at run time from the current state (e.g. GFM-safe row insert).
  const runDynamic = (make: (state: EditorState) => Command) => {
    const api = getApi()
    if (!api) return
    api.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      if (!isInTable(view.state)) return
      make(view.state)(view.state, view.dispatch as (tr: Transaction) => void, view as EditorView)
    })
    api.focus()
  }

  const align = (value: 'left' | 'center' | 'right') => {
    const api = getApi()
    if (!api) return
    api.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      if (!isInTable(view.state)) return
      ctx.get(commandsCtx).call(setAlignCommand.key, value)
    })
    api.focus()
  }

  return {
    // GFM tables must start with the header row, so a plain row can't go above
    // it (that splits the table). When the caret is in the header row, insert
    // below it instead — always keeps one valid table.
    addRowAbove: () =>
      runDynamic((state) => (inHeaderRow(state) ? addRowAfter : addRowBefore) as Command),
    addRowBelow: () => runPM(addRowAfter as Command),
    deleteRow: () => runPM(deleteRow as Command),

    addColRight: () =>
      runPM((getDir() === 'rtl' ? addColumnBefore : addColumnAfter) as Command),
    addColLeft: () =>
      runPM((getDir() === 'rtl' ? addColumnAfter : addColumnBefore) as Command),
    deleteColumn: () => runPM(deleteColumn as Command),

    deleteTable: () => runPM(deleteTable as Command),

    alignRight: () => align('right'),
    alignCenter: () => align('center'),
    alignLeft: () => align('left'),
  }
}
