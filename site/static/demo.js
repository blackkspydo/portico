// The animated walk-through on the landing page. It is a drawing of the dashboard that
// plays four short stories with sample data; it is not the dashboard and calls nothing.
(() => {
  const root = document.getElementById('demo')
  if (!root) return
  const W = 920, H = 580
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  const logo = '<svg width="20" height="22" viewBox="0 0 30 32" fill="var(--brand)"><path d="M1 29V16a14 14 0 1 1 28 0v13h-5V16a9 9 0 1 0-18 0v13z"/><path d="M9 29V16a6 6 0 1 1 12 0v13h-5V16a1 1 0 1 0-2 0v13z"/></svg>'
  const lock = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
  const globe = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/></svg>'

  root.innerHTML = `
    <div class="demo-tabs" role="tablist" aria-label="Walk-throughs"></div>
    <div class="demo-frame">
      <div class="demo-stage" aria-hidden="true">
        <div class="d-top">
          <div class="d-brand">${logo}Portico</div>
          <div class="d-nav"><span data-nav="services">Services</span><span data-nav="machines">Machines</span><span data-nav="devices">Devices</span></div>
          <div class="d-me"><code>v0.3.0</code>alex@example.com<i>A</i></div>
        </div>
        <div class="d-body"></div>
        <div class="d-layer"></div>
        <div class="d-cursor"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M5 3l14 8-6.2 1.6L9.6 19z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg></div>
      </div>
    </div>
    <div class="demo-bar">
      <span class="demo-caption" aria-live="polite"></span>
      <button type="button" class="demo-pause" aria-pressed="false">Pause</button>
    </div>`

  const tabs = root.querySelector('.demo-tabs')
  const frame = root.querySelector('.demo-frame')
  const stage = root.querySelector('.demo-stage')
  const body = root.querySelector('.d-body')
  const layer = root.querySelector('.d-layer')
  const cursor = root.querySelector('.d-cursor')
  const caption = root.querySelector('.demo-caption')
  const pause = root.querySelector('.demo-pause')

  let scale = 1
  const fit = () => { scale = frame.clientWidth / W; stage.style.transform = `scale(${scale})` }
  new ResizeObserver(fit).observe(frame)
  fit()

  // --- Playing ------------------------------------------------------------------------
  let run = 0, paused = false, onScreen = false, userChose = false
  const STOP = Symbol('stop')
  const check = id => { if (id !== run) throw STOP }

  function player(id) {
    const wait = async ms => {
      if (still) return check(id)
      let left = ms
      while (left > 0) {
        await new Promise(r => setTimeout(r, 40))
        check(id)
        if (!paused && onScreen && !document.hidden) left -= 40
      }
    }
    const $ = sel => stage.querySelector(sel)
    const say = text => { check(id); caption.textContent = text }
    const move = async target => {
      const el = typeof target === 'string' ? $(target) : target
      if (!el) return
      const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect()
      cursor.style.transform = `translate(${(a.left - b.left + a.width / 2) / scale}px,${(a.top - b.top + a.height / 2) / scale}px)`
      cursor.classList.add('on')
      await wait(720)
      return el
    }
    const click = async target => {
      const el = await move(target)
      if (!el) return
      cursor.classList.add('down'); el.classList.add('d-press')
      await wait(170)
      cursor.classList.remove('down'); el.classList.remove('d-press')
      await wait(140)
      return el
    }
    const type = async (target, text, each = 55) => {
      const el = typeof target === 'string' ? $(target) : target
      el.classList.add('d-typing')
      for (const ch of text) { el.textContent += ch; el.dispatchEvent(new Event('d-change')); await wait(each) }
      el.classList.remove('d-typing')
    }
    const put = (parent, html, where = 'beforeend') => {
      check(id)
      const host = typeof parent === 'string' ? $(parent) : parent
      host.insertAdjacentHTML(where, html)
      const el = where === 'afterbegin' ? host.firstElementChild : host.lastElementChild
      el.classList.add('d-in')
      return el
    }
    const view = (name, html) => {
      check(id)
      body.innerHTML = html; layer.innerHTML = ''
      for (const n of stage.querySelectorAll('[data-nav]')) n.classList.toggle('on', n.dataset.nav === name)
    }
    const dialog = html => put(layer, `<div class="d-veil"><div class="d-dialog">${html}</div></div>`)
    const close = () => { layer.querySelector('.d-veil')?.remove() }
    return { wait, $, say, move, click, type, put, view, dialog, close }
  }

  // --- Pieces of the dashboard ---------------------------------------------------------
  const access = (kind, note = '') => kind === 'public'
    ? `<span class="d-badge pub">${globe}Public</span>${note ? `<small class="d-until">${note}</small>` : ''}`
    : `<span class="d-badge">${lock}Private</span>`
  const status = s => `<span class="d-state ${s}"><i></i>${s === 'live' ? 'Live' : 'Starting'}</span>`
  const service = (name, machine, port, kind = 'private', state = 'live', hue = 24, note = '') => `
    <div class="d-tr" data-svc="${name}">
      <span class="d-app"><b class="d-icon" style="--h:${hue}"></b><span><strong>${name}</strong><small>${name}.example.com</small></span></span>
      <span><strong class="thin">${machine}</strong><small>Port ${port}</small></span>
      <span class="d-access">${access(kind, note)}</span>
      <span class="d-status">${status(state)}</span>
      <span class="d-more">···</span>
    </div>`
  const found = (title, name, machine, port, hue) => `
    <div class="d-tr found" data-app="${name}">
      <span class="d-app"><b class="d-icon" style="--h:${hue}"></b><span><strong>${title}</strong><small>${name}.example.com</small></span></span>
      <span class="thin">${machine}</span><span class="d-dim">HTTP · Port ${port}</span>
      <span class="d-btn">Make available</span>
    </div>`
  const services = () => `
    <div class="d-head"><div><div class="d-h">Services</div><div class="d-sub">Open your apps from anywhere and choose who can reach them.</div></div><span class="d-btn solid">+ Add by port</span></div>
    <div class="d-table" id="d-svc">
      <div class="d-tr d-th"><span>Service</span><span>Machine</span><span>Access</span><span>Status</span><span></span></div>
      ${service('grafana', 'living-room-pi', 3000, 'private', 'live', 24)}
      ${service('jellyfin', 'living-room-pi', 8096, 'private', 'live', 270)}
    </div>
    <div class="d-h2">Found on your machines</div>
    <div class="d-table" id="d-found">
      ${found('Paperless', 'paperless', 'living-room-pi', 8000, 215)}
      ${found('Uptime Kuma', 'uptime', 'studio-mac', 3001, 160)}
    </div>`
  const machine = (name, line, state = 'Online') => `
    <div class="d-tr wide" data-machine="${name}">
      <span class="d-app"><b class="d-icon box" style="--h:215"></b><span><strong>${name}</strong><small>${line}</small></span></span>
      <span class="d-status"><span class="d-state live"><i></i>${state}</span></span>
    </div>`
  const device = (name, line) => `
    <div class="d-tr wide" data-device="${name}">
      <span class="d-app"><b class="d-icon box" style="--h:160"></b><span><strong>${name}</strong><small>${line}</small></span></span>
      <span class="d-dim">Certificate</span>
    </div>`

  // A picture that reads as a QR code. It encodes nothing.
  function qr() {
    const n = 25; let seed = 7, cells = ''
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const eye = (x, y) => (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8)
    const inEye = (x, y) => {
      const ex = x < 7 ? x : x - (n - 7), ey = y < 7 ? y : y - (n - 7)
      return ex === 0 || ex === 6 || ey === 0 || ey === 6 || (ex > 1 && ex < 5 && ey > 1 && ey < 5)
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (eye(x, y) ? inEye(x, y) : rand() > 0.52) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`
    }
    return `<svg class="d-qr" viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><g fill="#111">${cells}</g></svg>`
  }

  // --- The four stories ----------------------------------------------------------------
  const flows = [
    {
      label: 'Private address',
      async play(d) {
        d.view('services', services())
        d.say('The dashboard lists the web apps it found on your machines.')
        await d.wait(1700)
        d.say('Choose “Make available” beside one.')
        await d.click('[data-app=paperless] .d-btn')
        d.dialog(`
          <div class="d-title">Make Paperless available</div>
          <div class="d-label">Name</div>
          <div class="d-input"><span id="d-name"></span></div>
          <div class="d-hint">Its address will be <b id="d-addr">….example.com</b></div>
          <div class="d-label">Who can open it</div>
          <div class="d-choice"><span class="on">${lock}<b>Private</b><small>Only your devices</small></span><span>${globe}<b>Public</b><small>Anyone with the link</small></span></div>
          <div class="d-actions"><span class="d-btn">Cancel</span><span class="d-btn solid" id="d-go">Make available</span></div>`)
        await d.wait(500)
        d.say('Give it a name. Private is the default: only your devices can open it.')
        const name = d.$('#d-name')
        name.addEventListener('d-change', () => { d.$('#d-addr').textContent = name.textContent + '.example.com' })
        await d.move('.d-input')
        await d.type(name, 'paperless')
        await d.wait(900)
        await d.click('#d-go')
        d.close()
        d.$('[data-app=paperless]').remove()
        d.put('#d-svc', service('paperless', 'living-room-pi', 8000, 'private', 'starting', 215))
        d.say('Portico writes the rule that guards it first, and only then creates the address.')
        await d.wait(2800)
        d.$('[data-svc=paperless] .d-status').innerHTML = status('live')
        d.say('About a minute later it is live at paperless.example.com, for your devices only.')
        await d.move('[data-svc=paperless] .d-app small')
        await d.wait(2600)
      },
    },
    {
      label: 'Public link',
      async play(d) {
        d.view('services', services())
        d.say('Want to show something to a friend? Open the service’s menu.')
        await d.wait(1200)
        await d.click('[data-svc=jellyfin] .d-more')
        const menu = d.put('[data-svc=jellyfin]', '<div class="d-menu"><span id="d-pub">Make public</span><span>Copy address</span><span class="red">Remove service</span></div>')
        await d.wait(350)
        await d.click('#d-pub')
        menu.remove()
        d.dialog(`
          <div class="d-title">Make jellyfin public</div>
          <div class="d-hint">Anyone with the link will be able to open it.</div>
          <div class="d-label">For how long</div>
          <div class="d-choice three"><span id="d-hour"><b>1 hour</b></span><span><b>1 day</b></span><span class="on"><b>Until I change it</b></span></div>
          <div class="d-actions"><span class="d-btn">Cancel</span><span class="d-btn solid" id="d-go">Make public</span></div>`)
        d.say('Choose how long it stays public.')
        await d.wait(500)
        const hour = await d.click('#d-hour')
        for (const o of hour.parentElement.children) o.classList.toggle('on', o === hour)
        await d.wait(500)
        await d.click('#d-go')
        d.close()
        const cell = d.$('[data-svc=jellyfin] .d-access')
        cell.innerHTML = access('public', 'Public for 1 hour')
        cell.classList.add('d-flash')
        d.say('Now anyone with the link can open jellyfin.example.com.')
        await d.wait(2600)
        d.say('When the time is up, it turns private again by itself.')
        for (const left of ['45 minutes', '20 minutes', '5 minutes', '1 minute']) {
          cell.querySelector('.d-until').textContent = 'Public for ' + left
          await d.wait(520)
        }
        cell.classList.remove('d-flash'); void cell.offsetWidth
        cell.innerHTML = access('private'); cell.classList.add('d-flash')
        await d.wait(2600)
      },
    },
    {
      label: 'Add a machine',
      async play(d) {
        d.view('machines', `
          <div class="d-head"><div><div class="d-h">Machines</div><div class="d-sub">The computers whose apps you can reach.</div></div><span class="d-btn solid" id="d-add">+ Add a machine</span></div>
          <div class="d-table" id="d-machines">
            ${machine('living-room-pi', '2 services · seen just now')}
            ${machine('studio-mac', '2 services · seen just now')}
          </div>`)
        d.say('To add a Raspberry Pi, server or PC, choose “Add a machine”.')
        await d.wait(1100)
        await d.click('#d-add')
        d.dialog(`
          <div class="d-title">Add a machine</div>
          <div class="d-label">On the new machine, run</div>
          <div class="d-code">portico join https://portico.example.com</div>
          <div class="d-label">Then type this code</div>
          <div class="d-big">K7QMD-2XHPA</div>
          <div class="d-hint center">Good for ten minutes, and for one use.</div>`).classList.add('left')
        await d.wait(1100)
        d.say('On the new machine, run one command and type the code.')
        const term = d.put(d.$('.d-layer'), '<div class="d-term"><div class="d-term-top"><i></i><i></i><i></i><span>office-pi</span></div><div class="d-term-body"><div><em>$ </em><span id="t1"></span></div></div></div>')
        const out = term.querySelector('.d-term-body')
        await d.wait(500)
        await d.type('#t1', 'portico join https://portico.example.com', 30)
        await d.wait(350)
        d.put(out, '<div>Pairing code: <span id="t2"></span></div>')
        await d.type('#t2', 'K7QMD-2XHPA', 70)
        await d.wait(350)
        d.put(out, '<div class="dim">This machine’s fingerprint</div>')
        d.put(out, '<div class="fp">a1b2-c3d4-e5f6-a7b8</div>')
        d.put(out, '<div class="dim">Waiting for you to approve it…</div>')
        await d.wait(900)
        d.close()
        d.put('#d-machines', `
          <div class="d-tr wide pending" data-machine="office-pi">
            <span class="d-app"><b class="d-icon box" style="--h:40"></b><span><strong>office-pi</strong><small>Waiting for approval · <span class="fp">a1b2-c3d4-e5f6-a7b8</span></small></span></span>
            <span class="d-status"><span class="d-btn solid" id="d-ok">Approve</span></span>
          </div>`)
        d.say('Approve it only if the dashboard shows the same fingerprint.')
        await d.wait(700)
        for (const f of stage.querySelectorAll('.fp')) f.classList.add('d-match')
        await d.wait(2300)
        await d.click('#d-ok')
        const row = d.$('[data-machine=office-pi]')
        row.outerHTML = machine('office-pi', 'Connected just now')
        d.put(out, '<div class="ok">✓ Approved. This machine is connected.</div>')
        d.say('It gets a tunnel of its own, and Portico keeps it connected.')
        await d.wait(3000)
      },
    },
    {
      label: 'Add your phone',
      async play(d) {
        d.view('devices', `<div class="d-narrow">
          <div class="d-head"><div><div class="d-h">Devices</div><div class="d-sub">The phones and laptops that can open your private services.</div></div><span class="d-btn solid" id="d-add">+ Add another device</span></div>
          <div class="d-table" id="d-devices">${device('MacBook Air', 'Added 12 days ago')}</div></div>`)
        d.say('A private address only opens on your devices. Add your phone.')
        await d.wait(1100)
        await d.click('#d-add')
        d.dialog(`
          <div class="d-title">Scan to add this device</div>
          ${qr()}
          <div class="d-hint center">Single use. Good for ten minutes.</div>`).classList.add('left')
        await d.wait(600)
        d.say('Scan the code with the new device. It needs no login.')
        const phone = d.put(d.$('.d-layer'), `
          <div class="d-phone"><div class="d-screen">
            <div class="d-ph-brand">${logo}Portico</div>
            <div class="d-ph-main" id="d-ph"><div class="d-ph-h">Add this device</div><div class="d-input"><span>My iPhone</span></div><span class="d-btn solid block">Continue</span></div>
          </div></div>`)
        await d.wait(1900)
        const screen = phone.querySelector('#d-ph')
        screen.innerHTML = '<div class="d-ph-h">Check this code</div><div class="d-big fp">4821-7730</div><div class="d-ph-note">Waiting for approval on your dashboard…</div>'
        d.close()
        d.put('#d-devices', `
          <div class="d-tr wide pending" data-device="req">
            <span class="d-app"><b class="d-icon box" style="--h:40"></b><span><strong>My iPhone</strong><small>Wants to be added · code <span class="fp">4821-7730</span></small></span></span>
            <span class="d-status"><span class="d-btn">Refuse</span><span class="d-btn solid" id="d-ok">Approve</span></span>
          </div>`, 'afterbegin')
        d.say('Approve it only if both screens show the same code.')
        await d.wait(700)
        for (const f of stage.querySelectorAll('.fp')) f.classList.add('d-match')
        await d.wait(2300)
        await d.click('#d-ok')
        d.$('[data-device=req]').outerHTML = device('My iPhone', 'Added just now')
        screen.innerHTML = '<div class="d-ph-done">✓</div><div class="d-ph-h">Certificate ready</div><div class="d-ph-note">Install it once, with the password shown here.</div><span class="d-btn solid block">Download</span>'
        d.say('The phone installs its certificate once. Its key never leaves the phone.')
        await d.wait(3200)
      },
    },
  ]

  // --- Controls ------------------------------------------------------------------------
  let current = 0
  flows.forEach((flow, i) => {
    const b = document.createElement('button')
    b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = flow.label
    b.addEventListener('click', () => { userChose = true; start(i) })
    tabs.append(b)
  })

  async function start(i) {
    current = i
    const id = ++run
    ;[...tabs.children].forEach((b, n) => b.setAttribute('aria-selected', String(n === i)))
    cursor.classList.remove('on', 'down')
    cursor.style.transform = `translate(${W * 0.55}px,${H * 0.6}px)`
    try {
      await flows[i].play(player(id))
      if (still) return
      await player(id).wait(700)
      start((i + 1) % flows.length)
    } catch (e) {
      if (e !== STOP) throw e
    }
  }

  pause.addEventListener('click', () => {
    paused = !paused
    pause.textContent = paused ? 'Play' : 'Pause'
    pause.setAttribute('aria-pressed', String(paused))
    root.classList.toggle('paused', paused)
  })
  if (still) pause.hidden = true

  new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting }, { threshold: 0.25 }).observe(frame)
  root.classList.add('ready')
  start(0)
})()
