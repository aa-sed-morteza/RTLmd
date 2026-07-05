import puppeteer from 'puppeteer-core'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const URL = 'http://localhost:4183/'
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
await page.goto(URL, { waitUntil: 'networkidle0' })
await page.waitForSelector('.empty__card')
await page.evaluate(() => [...document.querySelectorAll('.empty__actions .btn')].find((x) => x.textContent.includes('تازه')).click())
await page.waitForSelector('.milkdown .ProseMirror')
await page.evaluate(() => {
  const orig = URL.createObjectURL.bind(URL)
  window.__captured = null
  URL.createObjectURL = (blob) => { blob.text().then((t) => (window.__captured = t)); return orig(blob) }
})
const pm = await page.$('.milkdown .ProseMirror')
await pm.click()
await page.keyboard.type('این یک پاراگراف فارسی است.')
await page.keyboard.press('Enter')
await page.keyboard.type('This is an English paragraph.')
await new Promise((r) => setTimeout(r, 300))
const clickDirBtn = async (title) => {
  await page.evaluate((t) => { const b = [...document.querySelectorAll('.ribbon__btn')].find((x) => x.getAttribute('title') === t); b.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); b.click() }, title)
  await new Promise((r) => setTimeout(r, 250))
}
const putCaretIn = async (needle) => {
  await page.evaluate((n) => { const p = [...document.querySelectorAll('.milkdown .ProseMirror > p')].find((x) => x.textContent.includes(n)); const sel = window.getSelection(); const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); sel.removeAllRanges(); sel.addRange(r) }, needle)
  await new Promise((r) => setTimeout(r, 150))
}
const btnState = () => page.evaluate(() => { const g = (t) => { const b = [...document.querySelectorAll('.ribbon__btn')].find((x) => x.getAttribute('title') === t); return b?.getAttribute('aria-pressed') }; return { rtl: g('راست‌چین کردن بند'), ltr: g('چپ‌چین کردن بند'), auto: g('جهت خودکار (بر اساس متن)') } })
await putCaretIn('English')
console.log('ENGLISH auto-mode:', JSON.stringify(await btnState()))
await clickDirBtn('راست‌چین کردن بند')
console.log('ENGLISH after RTL lock:', JSON.stringify(await btnState()))
await clickDirBtn('جهت خودکار (بر اساس متن)')
console.log('ENGLISH after auto-reset:', JSON.stringify(await btnState()))
await page.evaluate(() => { const b = [...document.querySelectorAll('.toolbar__actions .iconbtn')].find((x) => x.getAttribute('title')?.includes('خروجی')); b.click() })
await new Promise((r) => setTimeout(r, 150))
await page.evaluate(() => [...document.querySelectorAll('.menu__item')].find((x) => x.textContent.includes('HTML')).click())
await new Promise((r) => setTimeout(r, 500))
const html = await page.evaluate(() => window.__captured)
if (html) {
  console.log('EXPORT doctype=%s font=%s len=%d', /^<!doctype html>/i.test(html), /Vazirmatn/.test(html), html.length)
  console.log('EXPORT paragraphs:', JSON.stringify([...html.matchAll(/<p[^>]*dir="([^"]+)"[^>]*>([^<]*)/g)].map((m) => ({ dir: m[1], text: m[2].slice(0, 16) }))))
} else console.log('EXPORT HTML not captured')
console.log('ERRORS:', errors.length ? errors.join('\n') : '(none)')
await browser.close()
