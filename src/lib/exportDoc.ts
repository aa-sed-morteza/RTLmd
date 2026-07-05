// Export the current document to a self-contained HTML file, or to PDF via the
// browser's print dialog. Both share one styled HTML template tuned for Persian
// typography (Vazirmatn, generous line-height, RTL-aware with per-block `dir`).

// Block elements get dir="auto" so each paragraph/heading/cell picks its own
// direction from its text — matching the editor's per-block behaviour. (Manual
// direction locks live only in the editor view and aren't part of the exported
// snapshot; automatic detection covers them on export.)
const BLOCK_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th, dd, dt, figcaption'

function withAutoDir(bodyHtml: string): string {
  const doc = new DOMParser().parseFromString(`<div>${bodyHtml}</div>`, 'text/html')
  doc.querySelectorAll(BLOCK_SELECTOR).forEach((el) => {
    if (!el.hasAttribute('dir')) el.setAttribute('dir', 'auto')
  })
  // Code blocks always read left-to-right.
  doc.querySelectorAll('pre, code').forEach((el) => el.setAttribute('dir', 'ltr'))
  return doc.body.firstElementChild?.innerHTML ?? bodyHtml
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;',
  )
}

const STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@100..900&family=JetBrains+Mono&display=swap');
:root { color-scheme: light; }
* { box-sizing: border-box; }
body {
  font-family: 'Vazirmatn', 'Tahoma', 'Segoe UI', system-ui, sans-serif;
  font-size: 12pt;
  line-height: 2;
  color: #1c1c1c;
  background: #fff;
  max-width: 820px;
  margin: 3rem auto;
  padding: 0 1.5rem;
}
h1, h2, h3, h4 { line-height: 1.5; font-weight: 800; margin: 1.6em 0 0.6em; }
h1 { font-size: 1.9em; }
h2 { font-size: 1.5em; }
h3 { font-size: 1.25em; }
p { margin: 0.7em 0; }
a { color: #2f6bff; }
ul, ol { padding-inline-start: 1.6em; margin: 0.6em 0; }
li { margin: 0.25em 0; }
blockquote {
  margin: 1em 0;
  padding-inline-start: 1.1em;
  border-inline-start: 3px solid #cdd4e0;
  color: #4d4d4d;
}
code {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace;
  font-size: 0.9em;
  background: #f1f2f5;
  padding: 0.1em 0.35em;
  border-radius: 4px;
}
pre {
  direction: ltr;
  text-align: left;
  background: #f6f8fa;
  border: 1px solid #e3e6ec;
  border-radius: 8px;
  padding: 1em 1.2em;
  overflow-x: auto;
}
pre code { background: none; padding: 0; font-size: 0.85em; }
img { max-width: 100%; height: auto; border-radius: 6px; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; }
th, td { border: 1px solid #d0d5dd; padding: 0.5em 0.75em; text-align: start; }
th { background: #f1f2f5; font-weight: 700; }
hr { border: none; border-top: 1px solid #d0d5dd; margin: 2em 0; }
@page { margin: 2cm; }
@media print {
  body { margin: 0; max-width: none; }
  a { color: inherit; text-decoration: underline; }
  pre, blockquote, table, img { break-inside: avoid; }
}
`

/** Build a complete, standalone HTML document string. */
export function buildHtmlDocument(title: string, bodyHtml: string, dir: 'rtl' | 'ltr'): string {
  return `<!doctype html>
<html lang="fa" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
${withAutoDir(bodyHtml)}
</body>
</html>`
}

/** Download the document as a `.html` file. */
export function downloadHtml(fileName: string, html: string): void {
  const name = fileName.replace(/\.(md|markdown|mdx)$/i, '') || 'document'
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}.html`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Print the document (the user picks "Save as PDF"). Renders into an offscreen
 * iframe so the app's own UI isn't printed, then cleans up afterwards.
 */
export function printHtml(html: string): void {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const cleanup = () => {
    // Give the print dialog time to grab the document before removal.
    setTimeout(() => iframe.remove(), 1000)
  }

  iframe.onload = () => {
    const win = iframe.contentWindow
    if (!win) return cleanup()
    const done = () => cleanup()
    win.addEventListener('afterprint', done, { once: true })
    // Wait for fonts so Persian text lays out correctly, then print.
    const fonts = (win.document as Document & { fonts?: FontFaceSet }).fonts
    const go = () => {
      win.focus()
      win.print()
    }
    if (fonts?.ready) fonts.ready.then(() => setTimeout(go, 60)).catch(go)
    else setTimeout(go, 300)
  }

  const doc = iframe.contentWindow?.document
  if (!doc) return cleanup()
  doc.open()
  doc.write(html)
  doc.close()
}
