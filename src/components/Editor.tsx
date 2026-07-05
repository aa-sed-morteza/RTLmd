import { useEffect, useRef } from 'react'
import { Crepe } from '@milkdown/crepe'
import { editorViewCtx } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { TextSelection } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { DOMSerializer } from '@milkdown/kit/prose/model'
import '@milkdown/crepe/theme/common/style.css'
import type { Dir } from '../lib/rtl'
import { computeActive, type ActiveState } from '../lib/active'
import { blockDir } from '../lib/blockDir'

// Common Crepe styles are imported above. Colour variables (light/dark) and all
// RTL fixes live in ../styles/crepe.css so we can toggle theme at runtime.

export type EditorApi = {
  getMarkdown: () => string
  /** Serialize the current document to clean HTML (for export). */
  getHTML: () => string
  /** Run an arbitrary Milkdown action with the editor context. */
  action: (fn: (ctx: Ctx) => void) => void
  /** Return keyboard focus to the editor (preserving selection). */
  focus: () => void
  /** Re-emit active/table state (for commands that don't change the document). */
  refreshActive: () => void
}

type Props = {
  /** Initial markdown. The parent remounts this component (via key) per file,
   *  so this is read once on mount. */
  initialValue: string
  dir: Dir
  onChange?: (markdown: string) => void
  /** Called once after the editor mounts, with the normalized initial markdown. */
  onReady?: (initialMarkdown: string) => void
  /** Called whenever the active formatting at the cursor changes. */
  onActive?: (active: ActiveState) => void
  /** Emits the DOM element of the table the cursor is in, or null when outside a table. */
  onTable?: (tableEl: HTMLElement | null) => void
  apiRef?: React.RefObject<EditorApi | null>
}

export function Editor({ initialValue, dir, onChange, onReady, onActive, onTable, apiRef }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onActiveRef = useRef(onActive)
  onActiveRef.current = onActive
  const onTableRef = useRef(onTable)
  onTableRef.current = onTable

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    let destroyed = false
    let active: Crepe | null = null
    let view: EditorView | null = null

    // Workaround: Milkdown's heading keymap swallows Backspace/Delete when the
    // caret is inside a heading (most visible on the first line / document
    // title), so the line "can only be written to, not erased". We intercept in
    // the capture phase — before ProseMirror's keydown handler — and perform the
    // single-character delete ourselves. Scoped to headings only, so code
    // blocks (CodeMirror) and block-boundary joins are untouched.
    const onKeyCapture = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return
      if (e.key !== 'Backspace' && e.key !== 'Delete') return
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      if (!view || !view.hasFocus()) return

      const { state } = view
      const sel = state.selection
      if (!(sel instanceof TextSelection) || !sel.empty) return
      const $from = sel.$from
      if ($from.parent.type.name !== 'heading') return

      if (e.key === 'Backspace') {
        if ($from.parentOffset === 0) return // let PM turn the heading into a paragraph
        e.preventDefault()
        e.stopImmediatePropagation()
        view.dispatch(state.tr.delete($from.pos - 1, $from.pos).scrollIntoView())
      } else {
        if ($from.parentOffset >= $from.parent.content.size) return
        e.preventDefault()
        e.stopImmediatePropagation()
        view.dispatch(state.tr.delete($from.pos, $from.pos + 1).scrollIntoView())
      }
    }
    root.addEventListener('keydown', onKeyCapture, true)

    const emitActive = (ctx: Ctx) => {
      try {
        onActiveRef.current?.(computeActive(ctx))
      } catch {
        /* schema mismatch — ignore, commands still work */
      }
    }

    // Detect which table (if any) the cursor is in, and emit its DOM element so
    // the app can float a context toolbar over it. Deduped so we only notify on
    // change, not on every keystroke/cursor move.
    let lastTableEl: HTMLElement | null = null
    const emitTable = () => {
      if (!view) return
      let el: HTMLElement | null = null
      try {
        const { from } = view.state.selection
        const at = view.domAtPos(from)?.node
        const start = at ? (at.nodeType === 1 ? (at as HTMLElement) : at.parentElement) : null
        el = start ? start.closest('.milkdown-table-block') ?? start.closest('table') : null
      } catch {
        el = null
      }
      if (el !== lastTableEl) {
        lastTableEl = el
        onTableRef.current?.(el)
      }
    }
    const emitAll = (ctx: Ctx) => {
      emitActive(ctx)
      emitTable()
    }

    const crepe = new Crepe({
      root,
      defaultValue: initialValue,
      features: {
        // Collaboration presence bar and the AI assistant aren't relevant here.
        [Crepe.Feature.TopBar]: false,
        [Crepe.Feature.AI]: false,
      },
      featureConfigs: {
        [Crepe.Feature.Placeholder]: {
          text: 'اینجا بنویسید… برای دستورها «/» را تایپ کنید',
          mode: 'doc',
        },
      },
    })

    // Per-block automatic + manual text direction (see ../lib/blockDir).
    crepe.editor.use(blockDir)

    crepe.on((listener) => {
      listener.markdownUpdated((ctx, markdown) => {
        onChangeRef.current?.(markdown)
        emitAll(ctx)
      })
      listener.selectionUpdated((ctx) => emitAll(ctx))
      listener.focus((ctx) => emitAll(ctx))
    })

    crepe
      .create()
      .then(() => {
        if (destroyed) {
          crepe.destroy()
          return
        }
        active = crepe
        crepe.editor.action((ctx) => {
          view = ctx.get(editorViewCtx)
        })
        if (apiRef) {
          apiRef.current = {
            getMarkdown: () => crepe.getMarkdown(),
            getHTML: () => {
              let html = ''
              crepe.editor.action((ctx) => {
                const { state } = ctx.get(editorViewCtx)
                const fragment = DOMSerializer.fromSchema(state.schema).serializeFragment(
                  state.doc.content,
                )
                const container = document.createElement('div')
                container.appendChild(fragment)
                html = container.innerHTML
              })
              return html
            },
            action: (fn) => crepe.editor.action(fn),
            focus: () => crepe.editor.action((ctx) => ctx.get(editorViewCtx).focus()),
            refreshActive: () => crepe.editor.action((ctx) => emitAll(ctx)),
          }
        }
        onReadyRef.current?.(crepe.getMarkdown())
      })
      .catch((err) => console.error('Crepe failed to initialise', err))

    return () => {
      destroyed = true
      root.removeEventListener('keydown', onKeyCapture, true)
      if (apiRef) apiRef.current = null
      if (active) active.destroy()
    }
    // Mount once; the parent keys this component by file path to reload content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={rootRef} dir={dir} className="editor-root" />
}
