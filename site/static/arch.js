// The animated diagram on the architecture page: dots travel along the paths of the
// drawing while a list of steps says what is happening.
(() => {
  const root = document.getElementById('arch')
  const svg = document.getElementById('arch-svg')
  if (!root || !svg) return
  const NS = 'http://www.w3.org/2000/svg'
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const tabs = root.querySelector('.arch-tabs')
  const list = root.querySelector('.arch-steps')
  const pause = root.querySelector('#arch-pause')
  const packets = svg.querySelector('#arch-packets')
  const badges = svg.querySelector('#arch-badges')

  let run = 0, paused = false, onScreen = false
  const STOP = Symbol('stop')

  function tools(id) {
    const check = () => { if (id !== run) throw STOP }
    const frame = () => new Promise(r => requestAnimationFrame(r))
    // Time only counts while the diagram is on screen and not paused.
    const wait = async ms => {
      if (still) return check()
      let left = ms, last = performance.now()
      while (left > 0) {
        const now = await frame(); check()
        if (!paused && onScreen && !document.hidden) left -= Math.min(now - last, 50)
        last = now
      }
    }
    const node = name => svg.querySelector('#n-' + name)
    const hit = async (name, kind = 'ok', ms = 900) => {
      check()
      const n = node(name)
      n.classList.add(kind)
      await wait(ms)
      if (!still) n.classList.remove(kind)
    }
    const badge = (name, text, kind = 'ok') => {
      check()
      const box = node(name).querySelector('rect').getBBox()
      const g = document.createElementNS(NS, 'g')
      g.setAttribute('class', 'badge ' + kind)
      const w = text.length * 6.6 + 18
      g.innerHTML = `<rect x="${box.x + box.width - w + 8}" y="${box.y - 11}" width="${w}" height="22" rx="11"/><text x="${box.x + box.width - w / 2 + 8}" y="${box.y + 4}">${text}</text>`
      badges.append(g)
    }
    // Sends one dot along a path, forwards or backwards.
    const travel = async (name, { back = false, kind = 'go', ms = 900 } = {}) => {
      check()
      const path = svg.querySelector('#e-' + name)
      path.classList.add('lit', kind); path.classList.toggle('back', back)
      if (still) return
      const length = path.getTotalLength()
      const dot = document.createElementNS(NS, 'circle')
      dot.setAttribute('r', 6.5); dot.setAttribute('class', 'dot ' + kind)
      packets.append(dot)
      let t = 0, last = performance.now()
      try {
        while (t < 1) {
          const p = path.getPointAtLength(length * (back ? 1 - t : t))
          dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y)
          const now = await frame(); check()
          if (!paused && onScreen && !document.hidden) t += Math.min(now - last, 50) / ms
          last = now
        }
      } finally { dot.remove() }
      path.classList.remove('lit', kind, 'back')
    }
    const along = async (names, opts) => { for (const n of names) await travel(n, opts) }
    return { wait, hit, badge, travel, along }
  }

  const stories = [
    {
      label: 'A private request',
      steps: [
        ['Your phone opens grafana.example.com and shows its certificate.', a => a.travel('device')],
        ['The firewall rule finds that certificate on your list, and lets the request through.', async a => { a.badge('edge', '✓ on the list'); await a.hit('edge'); await a.travel('gate') }],
        ['It goes down the machine’s tunnel. The machine dialled out to make that tunnel, so no port is open at home.', async a => { await a.hit('tunnel', 'ok', 300); await a.travel('tunnel', { ms: 1300 }) }],
        ['cloudflared hands the request to the app on localhost.', async a => { await a.travel('local', { ms: 500 }); await a.hit('app') }],
        ['The answer returns the same way.', a => a.along(['local', 'tunnel', 'gate', 'device'], { back: true, kind: 'ok', ms: 520 })],
      ],
    },
    {
      label: 'A stranger',
      steps: [
        ['Someone else learns the address and tries it.', a => a.travel('anyone', { kind: 'plain' })],
        ['The firewall rule sees no certificate from your list.', async a => { a.badge('edge', '✕ not on the list', 'no'); await a.hit('edge', 'no', 1300) }],
        ['Cloudflare answers 403. The request never reaches your home.', async a => { a.badge('anyone', '403', 'no'); await a.travel('anyone', { back: true, kind: 'no' }); await a.hit('anyone', 'no', 1200) }],
      ],
    },
    {
      label: 'A public link',
      steps: [
        ['You made jellyfin public for an hour. A friend opens the link.', a => a.travel('anyone', { kind: 'plain' })],
        ['The rule guards private addresses only, so this request passes.', async a => { a.badge('edge', 'public: passes'); await a.hit('edge'); await a.travel('gate', { kind: 'plain' }) }],
        ['Down the same tunnel, to the same app.', async a => { await a.travel('tunnel', { kind: 'plain', ms: 1200 }); await a.travel('local', { kind: 'plain', ms: 500 }); await a.hit('app') }],
        ['The answer returns.', a => a.along(['local', 'tunnel', 'gate', 'anyone'], { back: true, kind: 'ok', ms: 520 })],
        ['When the hour is up the machine stops serving it by itself, even if it cannot reach the dashboard.', async a => { a.badge('agent', 'time is up', 'no'); await a.hit('agent', 'no', 700); await a.travel('config', { kind: 'no', ms: 900 }); await a.hit('cfd', 'no', 1200) }],
      ],
    },
    {
      label: 'A machine checks in',
      steps: [
        ['Every 15 seconds, portico sends the dashboard a signed report: the apps it sees and what it is serving.', async a => { await a.hit('agent', 'ok', 400); await a.travel('sync', { ms: 1100 }) }],
        ['The dashboard checks the signature against that machine’s key. A replayed or unsigned request is refused.', async a => { a.badge('dash', '✓ signed'); await a.hit('dash', 'ok', 1300) }],
        ['The answer is the list of services the machine should serve.', a => a.travel('sync', { back: true, kind: 'ok', ms: 1100 })],
        ['The machine decides for itself: only its own localhost, and never ports such as SSH. Then it writes cloudflared’s configuration.', async a => { await a.hit('agent', 'ok', 900); await a.travel('config', { ms: 1100 }); await a.hit('cfd') }],
      ],
    },
    {
      label: 'Making a service',
      steps: [
        ['You open the dashboard. Cloudflare’s login lets only your email through.', async a => { await a.travel('login'); a.badge('access', '✓ you'); await a.hit('access') }],
        ['You choose “Make available” beside an app.', async a => { await a.travel('dash', { ms: 350 }); await a.hit('dash') }],
        ['Gate first: the dashboard writes the firewall rule that guards the new address.', async a => { await a.travel('api', { ms: 1100 }); a.badge('edge', 'rule written'); await a.hit('edge', 'ok', 1100) }],
        ['At its next check-in, the machine confirms it serves that port.', async a => { await a.travel('sync', { ms: 900 }); await a.travel('sync', { back: true, kind: 'ok', ms: 900 }) }],
        ['Address last: only now does the dashboard create the DNS record. The address works, and was never unguarded.', async a => { await a.travel('api', { ms: 1100 }); a.badge('tunnel', 'address live'); await a.hit('tunnel', 'ok', 1500) }],
      ],
    },
  ]

  stories.forEach((story, i) => {
    const b = document.createElement('button')
    b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = story.label
    b.addEventListener('click', () => start(i))
    tabs.append(b)
  })

  function reset() {
    packets.innerHTML = ''; badges.innerHTML = ''
    for (const el of svg.querySelectorAll('.lit,.ok,.no,.go,.plain,.back')) el.classList.remove('lit', 'ok', 'no', 'go', 'plain', 'back')
  }

  async function start(i) {
    const id = ++run
    const story = stories[i]
    ;[...tabs.children].forEach((b, n) => b.setAttribute('aria-selected', String(n === i)))
    list.innerHTML = story.steps.map(([text]) => `<li>${text}</li>`).join('')
    const a = tools(id)
    try {
      for (;;) {
        reset()
        for (const li of list.children) li.className = still ? 'on' : ''
        for (const [n, [, play]] of story.steps.entries()) {
          const li = list.children[n]
          li.className = 'on now'
          await play(a)
          await a.wait(700)
          li.className = 'on'
        }
        if (still) return
        await a.wait(2600)
      }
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
  new IntersectionObserver(e => { onScreen = e[0].isIntersecting }, { threshold: 0.2 }).observe(svg)
  root.classList.add('ready')
  start(0)
})()
