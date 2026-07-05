// Heuristic text-direction detection.
//
// Counts strong RTL letters (Hebrew, Arabic, Persian, etc.) vs. strong LTR
// letters (Latin), ignoring code spans/blocks which are almost always LTR.
// Ties resolve to RTL because this tool is Persian-first.

const RTL_CHARS = /[֐-׿؀-ۿ܀-ݏݐ-ݿࢠ-ࣿיִ-﷿ﹰ-﻿]/
const LTR_CHARS = /[A-Za-zÀ-ɏ]/

export type Dir = 'rtl' | 'ltr'

export function detectDir(markdown: string): Dir {
  const sample = markdown
    .replace(/```[\s\S]*?```/g, ' ') // fenced code
    .replace(/`[^`]*`/g, ' ') // inline code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images
    .replace(/\]\([^)]*\)/g, '] ') // link URLs
    .slice(0, 4000)

  let rtl = 0
  let ltr = 0
  for (const ch of sample) {
    if (RTL_CHARS.test(ch)) rtl++
    else if (LTR_CHARS.test(ch)) ltr++
  }
  return rtl >= ltr ? 'rtl' : 'ltr'
}
