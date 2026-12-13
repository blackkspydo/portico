// The menu button on small screens.
const button = document.querySelector('.menu-button')
const menu = document.getElementById('menu')
if (button && menu) {
  button.addEventListener('click', () => {
    const open = menu.classList.toggle('open')
    button.setAttribute('aria-expanded', String(open))
  })
}

// A copy button on every block of commands or code.
for (const block of document.querySelectorAll('article pre')) {
  if (!navigator.clipboard) break
  const copy = document.createElement('button')
  copy.type = 'button'
  copy.className = 'copy'
  copy.textContent = 'Copy'
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(block.querySelector('code').innerText.replace(/\n$/, ''))
      copy.textContent = 'Copied'
    } catch {
      copy.textContent = 'Could not copy'
    }
    setTimeout(() => { copy.textContent = 'Copy' }, 1600)
  })
  const wrap = document.createElement('div')
  wrap.className = 'pre'
  block.replaceWith(wrap)
  wrap.append(block, copy)
}

// Mark the heading being read in "On this page".
const links = [...document.querySelectorAll('.contents a')]
if (links.length && 'IntersectionObserver' in window) {
  const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]))
  const seen = new Set()
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)
    const first = [...byId.keys()].find(id => seen.has(id))
    if (first) for (const [id, a] of byId) a.classList.toggle('here', id === first)
  }, { rootMargin: '-60px 0px -60% 0px' })
  for (const id of byId.keys()) {
    const h = document.getElementById(id)
    if (h) observer.observe(h)
  }
}

// Buttons that copy the text of another element, named by its id in data-copy.
for (const button of document.querySelectorAll('[data-copy]')) {
  const source = document.getElementById(button.dataset.copy)
  if (!source || !navigator.clipboard) { button.hidden = true; continue }
  button.addEventListener('click', async () => {
    const label = button.textContent
    try {
      await navigator.clipboard.writeText(source.innerText.trim())
      button.textContent = 'Copied'
    } catch {
      button.textContent = 'Could not copy'
    }
    setTimeout(() => { button.textContent = label }, 1600)
  })
}
