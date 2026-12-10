// Teste de carga da parte que muita gente vai usar ao mesmo tempo: quem VISITA sites publicados.
// Sem dependência nova: usa fetch do Node. Uso:
//   npm run test:carga                       (sobe a API local em memória e mede)
//   BASE_URL=https://g3-api-hml.onrender.com npm run test:carga   (mede um ambiente já no ar)
// Os sites grandes (MVP Açaí e G3, com imagens embutidas) entram na medição: no modo local são publicados na API
// de teste; com BASE_URL, informe ENDERECOS=acai-da-thais-adda6e70,prumo-g3-ce54e884 (padrão da homologação).
// Variáveis: DURACAO_S (padrão 8 por etapa), CONCORRENCIAS (padrão 10,50,150),
//            LIMITE_P95_MS (padrão 400), LIMITE_ERROS (padrão 0.01 = 1%).
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { criarSiteMvpAcai } from '../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts'
import { criarSiteG3Institucional } from '../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional.ts'

const duracaoMs = Number(process.env.DURACAO_S ?? 8) * 1000
const concorrencias = (process.env.CONCORRENCIAS ?? '10,50,150').split(',').map(Number)
const limiteP95 = Number(process.env.LIMITE_P95_MS ?? 400)
const limiteErros = Number(process.env.LIMITE_ERROS ?? 0.01)
if (!Number.isFinite(duracaoMs) || duracaoMs <= 0 || !concorrencias.length || concorrencias.some(n => !Number.isInteger(n) || n <= 0) || !Number.isFinite(limiteP95) || limiteP95 <= 0 || !Number.isFinite(limiteErros) || limiteErros < 0 || limiteErros > 1) throw new Error('Parametros de carga invalidos.')

let base = process.env.BASE_URL
let servidor
let snapshot
const limpar = () => { servidor?.kill(); if (snapshot) { try { rmSync(snapshot, {recursive:true,force:true,maxRetries:3}) } catch {} } }
process.on('exit', limpar)
if (!base) {
  const dist = resolve('build/frontend')
  if (!existsSync(join(dist,'index.html'))) throw new Error('Execute npm run build antes do teste de carga.')
  snapshot = mkdtempSync(join(tmpdir(),'g3-carga-'))
  cpSync(dist,snapshot,{recursive:true})
  const porta = Number(process.env.CARGA_PORT ?? 3399)
  base = `http://127.0.0.1:${porta}`
  servidor = // Mesmo servidor dos testes e2e (código de confirmação fixo), para poder publicar os sites grandes.
spawn(process.execPath, ['--import', 'tsx', 'tests/config/servidor-teste.ts'], {
    env: {
      ...process.env, API_HOST: '127.0.0.1', API_PORT: String(porta),
      ADMIN_EMAIL: 'admin-carga@teste.local', ADMIN_PASSWORD: 'senha-da-admin-da-carga',
      JWT_SECRET: 'segredo-da-carga-com-mais-de-trinta-e-dois-caracteres',
      AUTH_LIMITE_TENTATIVAS: '1000', LOG_LEVEL: 'silent', NODE_ENV: 'test', DATABASE_URL: '', G3_DIST_TESTE: snapshot,
    },
    stdio: 'ignore',
  })
  let pronto = false
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    if (servidor.exitCode !== null) throw new Error('Servidor de carga encerrou antes de iniciar.')
    try { if ((await fetch(`${base}/api/v1/health`, {signal:AbortSignal.timeout(1000)})).ok) { pronto = true; break } } catch {}
    await esperar(200)
  }
  if (!pronto) throw new Error('Servidor de carga nao ficou pronto.')
}

// Publica os dois sites grandes na API local, na mesma conta (como em homologação).
async function publicarSitesGrandes() {
  const chamar = async (caminho, metodo = 'GET', corpo, token) => {
    const r = await fetch(base + caminho, { method: metodo, headers: { ...(corpo ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined })
    return { status: r.status, dados: await r.json().catch(() => ({})) }
  }
  const email = `carga-${Date.now()}@teste.local`
  const cadastro = await chamar('/api/v1/auth/register', 'POST', { nome: 'Carga', email, password: 'senha-segura-123' })
  const { dados: sessao, status } = await chamar('/api/v1/auth/register/verify', 'POST', { email, codigo: '123456' })
  const token = sessao.accessToken
  if (!token) throw new Error(`Cadastro de carga falhou (${cadastro.status}/${status}): ${JSON.stringify(sessao).slice(0, 200)}`)
  const primeiro = (await chamar('/api/v1/me/sites/rascunho', 'GET', undefined, token)).dados
  const segundo = (await chamar('/api/v1/me/sites', 'POST', undefined, token)).dados
  const publicar = async (site, website) => {
    const atual = (await chamar(`/api/v1/me/sites/rascunho?endereco=${site.endereco}`, 'GET', undefined, token)).dados
    const r = await chamar(`/api/v1/me/sites/rascunho?endereco=${site.endereco}`, 'PUT', { revisaoEsperada: atual.revisao, conteudo: { ...atual.conteudo, website }, publicado: true }, token)
    if (r.status !== 200) throw new Error(`Não consegui publicar ${site.endereco} (${r.status}): ${JSON.stringify(r.dados).slice(0, 200)}`)
  }
  await publicar(primeiro, criarSiteMvpAcai())
  await publicar(segundo, criarSiteG3Institucional())
  return [primeiro.endereco, segundo.endereco]
}

// Se algo falhar antes do fim, o servidor local que este script subiu não pode ficar rodando.
// A limpeza registrada acima tambem cobre falha durante a publicacao das fixtures.
const enderecosGrandes = process.env.BASE_URL
  ? (process.env.ENDERECOS ?? 'acai-da-thais-adda6e70,prumo-g3-ce54e884').split(',')
  : await publicarSitesGrandes()

// Cada cenário é uma rota que um visitante acessa. O site da Ana sempre existe e está publicado.
const cenarios = [
  { nome: 'API: ler site publicado', caminho: '/api/v1/sites/ana', tipo: 'json' },
  { nome: 'API: lista de exemplos', caminho: '/api/v1/exemplos', tipo: 'json' },
  { nome: 'Página: abrir /p/ana (casca do site)', caminho: '/p/ana', tipo: 'html' },
  { nome: 'Página: abrir /exemplos', caminho: '/exemplos', tipo: 'html' },
  { nome: 'API: health', caminho: '/api/v1/health', tipo: 'json' },
  ...enderecosGrandes.flatMap((endereco, i) => [
    { nome: `API: ler site grande ${i + 1} (${endereco})`, caminho: `/api/v1/sites/${endereco}`, tipo: 'json' },
    { nome: `Página: abrir /p/${endereco}`, caminho: `/p/${endereco}`, tipo: 'html' },
  ]),
  ...(await arquivosDoSite()),
]

// Arquivos JS e CSS que o navegador baixa para abrir um site publicado (nomes com hash, lidos da própria página).
async function arquivosDoSite() {
  try {
    const resposta = await fetch(`${base}/site-generico.html`,{signal:AbortSignal.timeout(10000)})
    if (!resposta.ok) throw new Error('HTTP '+resposta.status)
    const html = await resposta.text()
    return [...new Set(html.match(/assets\/[A-Za-z0-9_.-]+\.(js|css)/g) ?? [])].map((arquivo) => ({ nome: `Arquivo: ${arquivo}`, caminho: `/${arquivo}`, tipo: 'asset' }))
  } catch (erro) { throw new Error('Nao foi possivel descobrir os arquivos do site: '+erro.message) }
}

const percentil = (ordenado, p) => ordenado[Math.max(0, Math.ceil(ordenado.length * p)-1)] ?? 0

async function medir(cenario, concorrencia) {
  const latencias = []
  let erros = 0
  const causas = new Map()
  const falha = causa => { erros++; causas.set(causa,(causas.get(causa)??0)+1) }
  const fim = Date.now() + duracaoMs
  async function trabalhador() {
    while (Date.now() < fim) {
      const inicio = performance.now()
      try {
        const resposta = await fetch(base + cenario.caminho,{signal:AbortSignal.timeout(10000)})
        await resposta.arrayBuffer()
        const mime = resposta.headers.get('content-type') ?? ''
        if (!resposta.ok) falha('HTTP '+resposta.status)
        else if (cenario.tipo === 'json' && !mime.includes('application/json')) falha('MIME JSON incorreto')
        else if (cenario.tipo === 'asset' && (cenario.caminho.endsWith('.js') ? !/javascript|ecmascript/i.test(mime) : !mime.includes('text/css'))) falha('MIME asset incorreto')
        else if (cenario.tipo === 'html' && !mime.includes('text/html')) falha('MIME HTML incorreto')
      } catch (erro) {
        falha(String(erro?.cause?.code ?? erro?.name ?? 'rede'))
      }
      latencias.push(performance.now() - inicio)
    }
  }
  const comeco = Date.now()
  await Promise.all(Array.from({ length: concorrencia }, trabalhador))
  const segundos = (Date.now() - comeco) / 1000
  latencias.sort((a, b) => a - b)
  return {
    requisicoes: latencias.length,
    porSegundo: Math.round(latencias.length / segundos),
    p50: Math.round(percentil(latencias, 0.5)),
    p95: Math.round(percentil(latencias, 0.95)),
    p99: Math.round(percentil(latencias, 0.99)),
    taxaDeErro: latencias.length ? erros / latencias.length : 1,
    causas: Object.fromEntries(causas),
  }
}

console.log(`Alvo: ${base} | ${duracaoMs / 1000}s por etapa | limites: p95 <= ${limiteP95}ms, erros <= ${limiteErros * 100}%\n`)
let reprovou = false
const selecionados = cenarios.filter(c => !process.env.CARGA_FILTRO || c.caminho.includes(process.env.CARGA_FILTRO))
if (!selecionados.length) throw new Error('Nenhum cenario corresponde ao filtro.')
for (const cenario of selecionados) {
  console.log(cenario.nome)
  for (const concorrencia of concorrencias) {
    const r = await medir(cenario, concorrencia)
    const ok = r.p95 <= limiteP95 && r.taxaDeErro <= limiteErros
    if (!ok) reprovou = true
    if (r.taxaDeErro > 0) console.log('    causas: '+JSON.stringify(r.causas))
    console.log(
      `  ${String(concorrencia).padStart(4)} simultâneos  ${String(r.porSegundo).padStart(6)} req/s  p50 ${String(r.p50).padStart(4)}ms  p95 ${String(r.p95).padStart(4)}ms  p99 ${String(r.p99).padStart(4)}ms  erros ${(r.taxaDeErro * 100).toFixed(2)}%  ${ok ? 'OK' : 'ACIMA DO LIMITE'}`,
    )
  }
}

servidor?.kill()
console.log(reprovou ? '\nCARGA_REPROVADA' : '\nCARGA_OK')
process.exit(reprovou ? 1 : 0)
