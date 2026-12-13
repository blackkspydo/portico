// Makes the pictures shown when a page of the site is shared: one 1200×630 PNG per
// page, in static/og/. Run it with `make og` from the repository's root.
//
// The generator writes a small HTML page per picture (`go run . -cards <dir>`). This
// opens each in headless Chrome and saves what it shows. Pictures no page uses any more
// are deleted. Set CHROME to the browser's path if it is not where this looks.
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const chromePath = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(existsSync)
if (!chromePath) throw new Error('Chrome was not found. Set CHROME to its path.')

const work = mkdtempSync(join(tmpdir(), 'portico-og-'))
const cards = join(work, 'cards')
execFileSync('go', ['run', '.', '-cards', cards], { cwd: here, stdio: 'inherit' })

const port = 9400 + Math.floor(Math.random() * 400)
const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(work, 'profile')}`,
  '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630', 'about:blank'], { stdio: 'ignore' })
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
try {
  let target
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250)
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') } catch {}
  }
  if (!target) throw new Error('Chrome did not start.')
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise(resolve => socket.onopen = resolve)
  let last = 0
  const waiting = new Map()
  socket.onmessage = message => {
    const data = JSON.parse(message.data)
    if (data.id && waiting.has(data.id)) { waiting.get(data.id)(data.result); waiting.delete(data.id) }
  }
  const send = (method, params = {}) => new Promise(resolve => { waiting.set(++last, resolve); socket.send(JSON.stringify({ id: last, method, params })) })
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false })

  const out = join(here, 'static', 'og')
  mkdirSync(out, { recursive: true })
  const wanted = new Set()
  for (const file of readdirSync(cards).filter(name => name.endsWith('.html')).sort()) {
    const name = file.replace(/\.html$/, '.png')
    wanted.add(name)
    if (existsSync(join(out, name))) continue
    await send('Page.navigate', { url: pathToFileURL(join(cards, file)).href })
    // Wait for the fonts and the screenshot inside the picture to be drawn.
    await sleep(400)
    await send('Runtime.evaluate', { expression: 'Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode().catch(()=>{}))])', awaitPromise: true })
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } })
    writeFileSync(join(out, name), Buffer.from(shot.data, 'base64'))
    console.log('made', name)
  }
  for (const name of readdirSync(out)) {
    if (!wanted.has(name)) { rmSync(join(out, name)); console.log('removed', name) }
  }
  socket.close()
} finally {
  chrome.kill()
  await sleep(300)
  rmSync(work, { recursive: true, force: true })
}
