const el = id => document.getElementById(id)
async function ny() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789' // 31 tegn uden forvekslelige
  let s = ''
  while (s.length < 28) for (const b of crypto.getRandomValues(new Uint8Array(40))) if (b < 248 && s.length < 28) s += a[b % 31]
  const n = 'kr-' + s.match(/.{7}/g).join('-') // 28 tegn = 138 bit
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(n))
  el('n').textContent = n
  el('h').textContent = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}
document.querySelectorAll('[data-k]').forEach(k => k.addEventListener('click', async () => {
  const t = k.textContent
  try { await navigator.clipboard.writeText(el(k.dataset.k).textContent); k.textContent = 'Kopieret' } catch { k.textContent = 'Markér og kopiér selv' }
  setTimeout(() => (k.textContent = t), 1800)
}))
el('ny').addEventListener('click', ny)
ny()
