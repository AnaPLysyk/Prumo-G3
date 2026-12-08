// Onde a API mora. Em produção é a mesma origem da página; no `vite dev` (porta 5173) é a API local.
// Sem `window` (testes em Node que importam o renderizador) cai na mesma origem.
// Só a URL é comum aqui: sessão, cabeçalhos, erros e timeout continuam em cada cliente, porque
// requisição pública, autenticada e administrativa têm necessidades diferentes.
const emLocalhost = typeof window !== 'undefined' && ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
export const origemApi = emLocalhost && window.location.port === '5173' ? 'http://127.0.0.1:3333' : ''
export const api = (caminho: string) => `${origemApi}/api/v1${caminho}`
