import { expect, type APIRequestContext, type Page } from '@playwright/test'

// Verificações de "o front-end não pode mostrar o que não deve": senha, segredos e dados internos.
// Servem ao teste local (exposicao-no-navegador.spec.ts) e à jornada de homologação, com as mesmas regras.

const CAMPO_SENSIVEL = /(senha|password|passwd|hash|secret|segredo|apikey|api_key|private|database|refresh)/i
// Tudo que o token da sessão pode carregar. Qualquer campo novo precisa ser decidido aqui, de propósito.
const CAMPOS_PERMITIDOS_NO_TOKEN = ['usuarioId', 'papel', 'sessaoId', 'email', 'jti', 'sub', 'iat', 'exp']
const SEGREDO_NO_CODIGO = /(JWT_SECRET|BREVO_API_KEY|xkeysib-|DATABASE_URL|ADMIN_PASSWORD|GOOGLE_CLIENT_SECRET|postgres(?:ql)?:\/\/[^\s'"]+@|-----BEGIN [A-Z ]*PRIVATE KEY)/

// Começa a registrar o que a API devolve e o que o navegador pede; chame antes de entrar.
export function observarRede(page: Page) {
  const respostas: Array<{ url: string; corpo: string }> = []
  const pedidos: string[] = []
  page.on('request', (pedido) => { pedidos.push(pedido.url()) })
  page.on('response', async (resposta) => {
    if (!resposta.url().includes('/api/') || !(resposta.headers()['content-type'] ?? '').includes('json')) return
    try { respostas.push({ url: resposta.url(), corpo: await resposta.text() }) } catch { /* resposta já descartada */ }
  })
  return { respostas, pedidos }
}

function camposSensiveis(valor: unknown, caminho = ''): string[] {
  if (!valor || typeof valor !== 'object') return []
  return Object.entries(valor as Record<string, unknown>).flatMap(([chave, filho]) => [
    ...(CAMPO_SENSIVEL.test(chave) ? [`${caminho}${chave}`] : []),
    ...camposSensiveis(filho, `${caminho}${chave}.`),
  ])
}

// Depois de entrar: a senha não aparece em armazenamento, cookie legível, página nem URL; o token só carrega o permitido;
// e a API não devolve campo de senha, hash ou segredo.
export async function conferirNadaSensivelNoNavegador(page: Page, rede: ReturnType<typeof observarRede>, senha: string) {
  const guardado = await page.evaluate(() => ({
    local: JSON.stringify({ ...localStorage }),
    sessao: JSON.stringify({ ...sessionStorage }),
    cookies: document.cookie,
    pagina: document.documentElement.outerHTML,
    globais: Object.keys(window).filter((chave) => /token|senha|password|secret|jwt/i.test(chave)),
    tipoDoCampo: document.querySelector('input[type="password"]') ? 'password' : null,
  }))
  expect(guardado.local, 'localStorage').not.toContain(senha)
  expect(guardado.sessao, 'sessionStorage').not.toContain(senha)
  expect(guardado.cookies, 'cookies legíveis pelo JavaScript').not.toContain(senha)
  expect(guardado.pagina, 'HTML da página').not.toContain(senha)
  expect(guardado.globais, 'variáveis globais com cara de segredo').toEqual([])
  expect(rede.pedidos.filter((url) => url.includes(encodeURIComponent(senha)) || url.includes(senha)), 'senha em URL').toEqual([])

  const token = await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))
  if (token) {
    const carga = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as Record<string, unknown>
    expect(Object.keys(carga).filter((campo) => !CAMPOS_PERMITIDOS_NO_TOKEN.includes(campo)), 'campos inesperados dentro do token').toEqual([])
  }

  const achados = rede.respostas.flatMap(({ url, corpo }) => {
    try { return camposSensiveis(JSON.parse(corpo)).map((campo) => `${new URL(url).pathname} :: ${campo}`) } catch { return [] }
  })
  expect([...new Set(achados)], 'campos de senha, hash ou segredo em respostas da API').toEqual([])
}

// Ao sair, nada da pessoa fica no aparelho: nem token, nem o texto que ela escreveu.
export async function conferirAparelhoLimpoDepoisDeSair(page: Page, textoEscrito: string) {
  const restos = await page.evaluate(() => ({
    local: Object.entries(localStorage),
    sessao: Object.entries(sessionStorage),
  }))
  expect(restos.sessao, 'sessionStorage depois de sair').toEqual([])
  expect(restos.local.filter(([chave]) => /sessao|token|rascunho|preferencias/i.test(chave)).map(([chave]) => chave), 'chaves da pessoa em localStorage depois de sair').toEqual([])
  expect(JSON.stringify(restos.local), 'texto escrito pela pessoa em localStorage').not.toContain(textoEscrito)
}

// Cabeçalhos que protegem o navegador de quem visita; o HSTS só vale (e só é exigido) em https.
export async function conferirCabecalhosDeSeguranca(request: APIRequestContext, baseURL: string) {
  const resposta = await request.get('/')
  const cabecalhos = resposta.headers()
  expect(cabecalhos['content-security-policy']).toContain("script-src 'self'")
  expect(cabecalhos['content-security-policy']).toContain("object-src 'none'")
  expect(cabecalhos['content-security-policy']).toContain("frame-ancestors 'self'")
  expect(cabecalhos['x-content-type-options']).toBe('nosniff')
  expect(cabecalhos['x-frame-options']).toBe('SAMEORIGIN')
  expect(cabecalhos['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(cabecalhos['x-powered-by']).toBeUndefined()
  if (baseURL.startsWith('https://')) expect(cabecalhos['strict-transport-security']).toContain('max-age=')
  const api = await request.get('/api/v1/auth/me')
  expect(api.status()).toBe(401)
  expect(api.headers()['cache-control']).toContain('no-store')
}

// O que o navegador baixa não pode conter segredo do servidor nem mapa de código-fonte.
export async function conferirArquivosPublicosSemSegredo(page: Page, request: APIRequestContext) {
  const arquivos = new Set<string>()
  page.on('response', (resposta) => { if (/\.(?:js|css)(?:\?|$)/.test(resposta.url())) arquivos.add(resposta.url()) })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect(arquivos.size, 'arquivos JS e CSS carregados pela página').toBeGreaterThan(0)
  for (const url of arquivos) {
    const resposta = await request.get(url)
    const texto = await resposta.text()
    expect(texto.match(SEGREDO_NO_CODIGO)?.[0] ?? null, `segredo dentro de ${new URL(url).pathname}`).toBeNull()
    expect(texto, `mapa de código-fonte em ${new URL(url).pathname}`).not.toMatch(/\/\/# sourceMappingURL=/)
    // O servidor responde a caminhos desconhecidos com a página inicial (HTML): isso não é um mapa de código.
    const mapa = await request.get(`${url}.map`)
    const ehMapa = mapa.status() === 200 && !(mapa.headers()['content-type'] ?? '').includes('text/html')
    expect(ehMapa, `${new URL(url).pathname}.map não pode ser publicado`).toBe(false)
  }
}
