// Kører før siden tegnes, så der ikke blinkes med det forkerte tema
(function () {
  var v = 'system'
  try { v = localStorage.getItem('kr-tema') || 'system' } catch (e) {}
  var m = v === 'moerk' || (v === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.tema = m ? 'moerk' : 'lys'
})()
