// Aplica o tema salvo antes da primeira pintura (evita "flash" de tema errado).
// Arquivo externo para permitir uma Content-Security-Policy sem 'unsafe-inline' em scripts.
try {
  var t = localStorage.getItem('autobots.theme')
  if (!t) t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  document.documentElement.dataset.theme = t
} catch (e) {}
