import { spawn } from 'node:child_process'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PORT = 9950 + Math.floor(Math.random() * 40)
const child = spawn(EDGE, ['--no-sandbox', '--no-first-run', '--hide-scrollbars', '--window-size=1720,1000', `--remote-debugging-port=${PORT}`, `--user-data-dir=D:/tmp/cdp-scroll-${PORT}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let page
for (let i = 0; i < 80 && !page; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); page = l.find((t) => t.type === 'page' && t.webSocketDebuggerUrl) } catch {} if (!page) await sleep(250) }
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0; const pending = new Map()
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } })
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej) })
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.result?.value
await send('Page.enable'); await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 1720, height: 1000, deviceScaleFactor: 1, mobile: false })
const art = '/blog/%E7%AC%94%E8%AE%B0/%E9%9F%B3%E4%B9%90/%F0%9D%84%9Esibelius/%E6%97%A5%E5%BC%8F%E6%B5%84%E6%9B%B8%E7%9A%84%E5%8F%82%E6%95%B0%E6%B3%A8%E6%84%8F%E4%BA%8B%E9%A1%B9'
await send('Page.navigate', { url: `http://localhost:3006${art}?probe=${PORT}` })
for (let i = 0; i < 45; i++) { await sleep(2000); if (await ev(`document.querySelectorAll('.prose-img').length`)) break }
await ev(`(() => { const i = document.querySelector('.prose-img'); i.scrollIntoView({block:'center'}); i.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); return 1 })()`)
for (let i = 0; i < 20; i++) { await sleep(400); if (await ev(`!!document.querySelector('.lightbox-img')`)) break }
await ev(`(() => { document.querySelector('.lightbox-img').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); return 1 })()`)
await sleep(900)
console.log('ZOOM:', await ev(`(() => {
  const w = document.querySelector('.lightbox-content-wrapper')
  const i = document.querySelector('.lightbox-img')
  const r = i.getBoundingClientRect()
  return JSON.stringify({
    img: Math.round(r.width)+'x'+Math.round(r.height),
    wrapperClient: w.clientWidth+'x'+w.clientHeight,
    scrollSize: w.scrollWidth+'x'+w.scrollHeight,
    scrollPos: w.scrollLeft+','+w.scrollTop,
    expectedCenter: Math.round((w.scrollWidth-w.clientWidth)/2)+','+Math.round((w.scrollHeight-w.clientHeight)/2),
  })
})()`))
child.kill(); process.exit(0)
