// Configuração em tempo de execução (opcional). Permite apontar a MESMA build para outra API
// sem recompilar (usado pela imagem Docker: o entrypoint reescreve este arquivo).
// Prioridade da URL da API: window.__APP_CONFIG__.apiUrl > VITE_API_URL.
window.__APP_CONFIG__ = { apiUrl: '' }
