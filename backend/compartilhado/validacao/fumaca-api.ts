import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import modeloStudio from '../../sites-gerados/modelos-e-exemplos/modelo-studio.json' with { type: 'json' }

// Fumaça da API real: percorre o ciclo de vida multi-site pelo HTTP interno
// (controller, service, repository) conferindo status, códigos de erro, isolamento entre
// contas, revisão otimista e os campos que a interface consome. Regras comerciais finas,
// telemetria por componente e persistência ficam nos testes unitários e de integração;
// aqui o objetivo é provar que a superfície publicada está ligada e serializa de verdade.
// O e-mail é a única fronteira externa simulada, porque a fumaça não pode enviar mensagem real.

process.env.API_HOST = '127.0.0.1'
process.env.API_PORT = '3333'
process.env.FRONTEND_ORIGIN = 'http://localhost:5173'
process.env.ADMIN_EMAIL = 'api-smoke@teste.local'
process.env.ADMIN_PASSWORD = 'api-smoke-password'
process.env.JWT_SECRET = 'api-smoke-secret-with-enough-entropy'
process.env.JWT_EXPIRES_IN = '15m'

const { buildApp } = await import('../aplicacao.js')

const emailsEnviados: any[] = []
const app = await buildApp({
  autenticacao: {
    enviadorEmail: { estaConfigurado: () => true, enviar: async (mensagem) => { emailsEnviados.push(mensagem); return {} } },
    gerarCodigo: () => '123456',
  },
})
await app.ready()

let checks = 0
const check = (condition: unknown, message: string) => {
  assert.ok(condition, message)
  checks += 1
  console.log(`PASS | ${message}`)
}

const chamar = (metodo: string, url: string, opts: Record<string, unknown> = {}) =>
  app.inject({ method: metodo as any, url, ...opts })

const corpo = <T>(resposta: { body: string }): T => JSON.parse(resposta.body) as T
const codigo = (resposta: { statusCode: number }) => resposta.statusCode
const foiAceito = (resposta: { statusCode: number }) => resposta.statusCode >= 200 && resposta.statusCode < 300

// Diferença entre dois JSON, caminho a caminho: `esperado` é o documento que foi enviado,
// `recebido` é o que a API devolve. ": faltando" = o campo se perdeu no ida e volta (perda real de
// conteúdo); ": extra" = a resposta acrescentou algo; demais linhas são valores diferentes.
const caminhosDivergentes = (esperado: any, recebido: any, trilha = '$'): string[] => {
  if (esperado === recebido) return []
  if (Array.isArray(esperado) || Array.isArray(recebido)) {
    if (!Array.isArray(esperado) || !Array.isArray(recebido)) return [`${trilha}: tipo`]
    if (esperado.length !== recebido.length) return [`${trilha}: ${esperado.length} itens -> ${recebido.length} itens`]
    return esperado.flatMap((item, indice) => caminhosDivergentes(item, recebido[indice], `${trilha}[${indice}]`))
  }
  if (esperado === null || recebido === null || typeof esperado !== 'object' || typeof recebido !== 'object') {
    return [`${trilha}: ${JSON.stringify(esperado)} -> ${JSON.stringify(recebido)}`]
  }
  const divergencias: string[] = []
  for (const chave of Object.keys(esperado)) {
    if (recebido[chave] === undefined) divergencias.push(`${trilha}.${chave}: faltando`)
    else divergencias.push(...caminhosDivergentes(esperado[chave], recebido[chave], `${trilha}.${chave}`))
  }
  for (const chave of Object.keys(recebido)) {
    if (esperado[chave] === undefined) divergencias.push(`${trilha}.${chave}: extra`)
  }
  return divergencias
}

// Rotas de que a interface e os consumidores dependem. Se alguma sumir, a fumaça falha aqui.
const ROTAS_OBRIGATORIAS = [
  'get /api/v1/health',
  'post /api/v1/auth/register',
  'post /api/v1/auth/login',
  'get /api/v1/me/sites',
  'post /api/v1/me/sites',
  'get /api/v1/me/sites/rascunho',
  'put /api/v1/me/sites/rascunho',
  'put /api/v1/me/sites/endereco',
  'post /api/v1/me/sites/despublicar',
  'delete /api/v1/me/sites/{endereco}',
  'get /api/v1/sites/{endereco}',
  'post /api/v1/sites/{endereco}/contato',
  'post /api/v1/sites/{endereco}/eventos',
  'post /api/v1/sites/{endereco}/assistant/messages',
  'get /api/v1/me/desempenho',
  'get /api/v1/admin/usuarios',
]

// Modelo de portfólio único, substituído por /me/sites e /sites/{endereco}.
const ROTAS_LEGADAS = /\/api\/v1\/(portfolio|portfolios|profile|hero|projects|experience|appearance)\b/

try {
  // ---- Saúde e superfície pública ----
  check(codigo(await chamar('GET', '/api/v1/health')) === 200, 'GET /api/v1/health retorna 200')
  check(codigo(await chamar('GET', '/api/v1/health/ready')) === 200, 'GET /api/v1/health/ready retorna 200')

  const siteDaAdministradora = await chamar('GET', '/api/v1/sites/ana')
  check(codigo(siteDaAdministradora) === 200, 'GET /api/v1/sites/{endereco} é público')
  const publico = corpo<any>(siteDaAdministradora)
  check(publico.publicado === true, 'o site publicado se anuncia publicado')
  check(publico.conteudoPublicado === undefined, 'a leitura pública não recebe o rascunho privado')
  check(Boolean(publico.conteudo), 'a leitura pública devolve o conteúdo do site')
  check(publico.alteracoesNaoPublicadas === undefined, 'o visitante não recebe o sinal de alterações não publicadas')
  check(codigo(await chamar('GET', '/api/v1/sites/nao-existe-na-fumaca')) === 404, 'endereço desconhecido devolve 404')

  const planos = corpo<any[]>(await chamar('GET', '/api/v1/planos'))
  check(Array.isArray(planos) && planos.length > 0, 'GET /api/v1/planos lista os planos')
  check(
    planos.every((plano) => typeof plano.id === 'string' && typeof plano.valorCentavos === 'number'),
    'cada plano tem id e preço, que é o que a tela de assinatura lê',
  )

  const exemplos = corpo<any>(await chamar('GET', '/api/v1/exemplos'))
  check(Array.isArray(exemplos), 'GET /api/v1/exemplos devolve a lista de sites vitrine')

  // ---- Swagger gerado a partir das rotas registradas ----
  check(codigo(await chamar('GET', '/docs/json')) === 200, 'GET /docs/json expõe o contrato aberto')
  const contrato = app.swagger() as any
  const operacoes = new Set<string>()
  for (const [caminho, metodos] of Object.entries<any>(contrato.paths ?? {})) {
    for (const metodo of Object.keys(metodos)) operacoes.add(`${metodo} ${caminho}`)
  }
  const faltando = ROTAS_OBRIGATORIAS.filter((rota) => !operacoes.has(rota))
  check(faltando.length === 0, `as rotas obrigatórias existem no Swagger (faltando: ${faltando.join(', ') || 'nenhuma'})`)
  const legadas = Array.from(operacoes).filter((rota) => ROTAS_LEGADAS.test(rota))
  check(legadas.length === 0, `nenhuma rota legada de portfólio único voltou: ${legadas.join(', ') || 'nenhuma'}`)
  const semDescricao = Object.entries<any>(contrato.paths ?? {})
    .flatMap(([caminho, metodos]) =>
      Object.entries(metodos)
        .filter(([metodo]) => metodo !== 'parameters')
        .filter(([, operacao]: [string, any]) => typeof operacao.description !== 'string' || operacao.description.length === 0)
        .map(([metodo]) => `${metodo} ${caminho}`),
    )
    .sort((a, b) => a.localeCompare(b, 'en'))
  check(semDescricao.length === 0, `toda operação do Swagger tem descrição (faltando: ${semDescricao.join(', ') || 'nenhuma'})`)
  // Cada operação explica quem chama, a requisição e o arquivo responsável (vem do registro da rota).
  const semArquivo = Object.entries<any>(contrato.paths ?? {})
    .flatMap(([caminho, metodos]) =>
      Object.entries<any>(metodos)
        .filter(([, operacao]) => !String(operacao.description).includes('**Arquivo responsável:**') || !operacao.description.includes('**Requisição:**'))
        .map(([metodo]) => `${metodo} ${caminho}`),
    )
    .sort((a, b) => a.localeCompare(b, 'en'))
  check(semArquivo.length === 0, `toda operação do Swagger traz requisição e arquivo responsável (faltando: ${semArquivo.join(', ') || 'nenhuma'})`)

  // ---- Autenticação ----
  // Escrita sem token tem que ser recusada antes de qualquer efeito. Os corpos aqui são válidos de
  // propósito: com corpo malformado o Fastify responde 400 pela validação e a autenticação nem é
  // alcançada, o que deixaria o teste verde sem provar nada.
  const escritaSemToken = await chamar('DELETE', '/api/v1/me/sites/ana')
  check(codigo(escritaSemToken) === 401, `DELETE sem JWT retorna 401 (veio ${codigo(escritaSemToken)})`)
  const despublicarSemToken = await chamar('POST', '/api/v1/me/sites/despublicar', { payload: { revisaoEsperada: 1 } })
  check(codigo(despublicarSemToken) === 401, `POST despublicar com corpo válido e sem JWT retorna 401 (veio ${codigo(despublicarSemToken)})`)
  const administracaoSemToken = await chamar('PUT', '/api/v1/admin/comercial/campanha', {
    payload: { ativa: false, titulo: '', mensagem: '', cor: '#3366ff', inicio: '', fim: '', exibirPlanos: true, exibirConta: true },
  })
  check(codigo(administracaoSemToken) === 401, `escrita administrativa sem JWT retorna 401 (veio ${codigo(administracaoSemToken)})`)
  const corpoInvalidoSemToken = await chamar('PUT', '/api/v1/me/sites/rascunho', { payload: { revisaoEsperada: 1, conteudo: {}, publicado: false } })
  check(!foiAceito(corpoInvalidoSemToken), `corpo fora do contrato nunca é aceito sem JWT (${codigo(corpoInvalidoSemToken)})`)

  const loginInvalido = await chamar('POST', '/api/v1/auth/login', {
    payload: { email: 'api-smoke@teste.local', password: 'senha-errada' },
  })
  check(codigo(loginInvalido) === 401, 'login inválido retorna 401')
  check(!corpo<any>(loginInvalido).accessToken, 'login inválido não emite token')

  const administradora = corpo<any>(await chamar('POST', '/api/v1/auth/login', {
    payload: { email: 'api-smoke@teste.local', password: 'api-smoke-password' },
  }))
  check(typeof administradora.accessToken === 'string' && administradora.accessToken.length > 20, 'login válido retorna accessToken')
  const comoAdmin = { authorization: `Bearer ${administradora.accessToken}` }

  const sessao = corpo<any>(await chamar('GET', '/api/v1/auth/me', { headers: comoAdmin }))
  check(sessao.papel === 'administradora', 'GET /api/v1/auth/me devolve o papel que vem do token')
  const idDaAdministradora: string = sessao.id
  check(typeof idDaAdministradora === 'string' && idDaAdministradora.length > 0, 'a sessão devolve o identificador da própria conta')
  check(!/senhaHash|tokenHash|codigoHash/.test(JSON.stringify(sessao)), 'a sessão não devolve credencial nenhuma')

  const senhaDaConta = `Fumaca-${randomUUID()}`
  const registro = corpo<any>(await chamar('POST', '/api/v1/auth/register', {
    remoteAddress: '203.0.113.9',
    payload: { nome: 'Conta Fumaça', email: 'fumaca@teste.local', password: senhaDaConta },
  }))
  check(typeof registro.message === 'string', 'POST /api/v1/auth/register não revela se o e-mail já existe')
  const convite = emailsEnviados.find((mensagem) => mensagem.tipo === 'confirmar-cadastro' && mensagem.para === 'fumaca@teste.local')
  check(Boolean(convite?.codigo), 'o cadastro envia o código de confirmação')

  const confirmada = corpo<any>(await chamar('POST', '/api/v1/auth/register/verify', {
    payload: { email: 'fumaca@teste.local', codigo: convite.codigo },
  }))
  check(typeof confirmada.accessToken === 'string', 'confirmar o cadastro ativa a conta e emite sessão')
  const comoComum = { authorization: `Bearer ${confirmada.accessToken}` }

  // ---- Isolamento entre contas ----
  const sitesDoComum = corpo<any[]>(await chamar('GET', '/api/v1/me/sites', { headers: comoComum }))
  check(Array.isArray(sitesDoComum) && sitesDoComum.length >= 1, 'toda conta nasce com um site próprio')
  check(sitesDoComum.every((site) => site.endereco !== 'ana'), 'a conta nova não vê o site da administradora')
  check(codigo(await chamar('GET', '/api/v1/admin/usuarios', { headers: comoComum })) === 403, 'conta comum não lista as contas da plataforma')
  check(codigo(await chamar('GET', '/api/v1/admin/comercial/visao-geral', { headers: comoComum })) === 403, 'conta comum não lê a visão comercial')

  const invasao = await chamar('DELETE', '/api/v1/me/sites/ana', { headers: comoComum })
  check(!foiAceito(invasao), `site de outra conta não é apagável (${codigo(invasao)})`)
  check(codigo(await chamar('GET', '/api/v1/sites/ana')) === 200, 'o site da administradora continua no ar depois da tentativa')

  // ---- Ciclo de vida de um site novo ----
  const criado = corpo<any>(await chamar('POST', '/api/v1/me/sites', { headers: comoAdmin }))
  check(typeof criado.endereco === 'string' && typeof criado.revisao === 'number', 'POST /api/v1/me/sites devolve endereço e revisão')
  const selecao = `endereco=${encodeURIComponent(criado.endereco)}`

  const rascunho = corpo<any>(await chamar('GET', `/api/v1/me/sites/rascunho?${selecao}`, { headers: comoAdmin }))
  check(rascunho.publicado === false, 'site recém-criado ainda não está no ar')
  check(Boolean(rascunho.conteudo?.website), 'o rascunho traz o documento editável do site')
  check(Boolean(rascunho.usuarioId), 'a dona recebe o identificador da própria conta no rascunho')

  const conteudoEditado = {
    ...rascunho.conteudo,
    website: { ...rascunho.conteudo.website, nome: 'Site da fumaça' },
  }
  const salvo = corpo<any>(await chamar('PUT', `/api/v1/me/sites/rascunho?${selecao}`, {
    headers: comoAdmin,
    payload: { revisaoEsperada: rascunho.revisao, conteudo: conteudoEditado, publicado: false },
  }))
  check(salvo.revisao === rascunho.revisao + 1, 'salvar o rascunho incrementa a revisão')
  check(salvo.publicado === false, 'salvar rascunho não publica')
  check(
    !('enderecosAnteriores' in salvo),
    'o salvamento não inventa endereços anteriores: eles vêm só na leitura e na troca de endereço',
  )
  check(
    Array.isArray(corpo<any>(await chamar('GET', `/api/v1/me/sites/rascunho?${selecao}`, { headers: comoAdmin })).enderecosAnteriores),
    'a leitura do rascunho da dona lista os endereços anteriores (vazio enquanto não houve troca)',
  )

  const conflito = await chamar('PUT', `/api/v1/me/sites/rascunho?${selecao}`, {
    headers: comoAdmin,
    payload: { revisaoEsperada: rascunho.revisao, conteudo: conteudoEditado, publicado: false },
  })
  check(codigo(conflito) === 409, 'revisão antiga devolve 409')
  check(corpo<any>(conflito).code === 'CONFLITO_REVISAO', 'o conflito devolve CONFLITO_REVISAO')

  // O Fastify descarta chave fora do contrato (additionalProperties: false), então o corpo não tem
  // como trocar a dona do salvamento: a identidade continua vindo só da sessão.
  const idDaComum = corpo<any>(await chamar('GET', '/api/v1/auth/me', { headers: comoComum })).id
  check(typeof idDaComum === 'string' && idDaComum !== idDaAdministradora, 'as duas contas têm identificadores próprios')
  const reescrito = await chamar('PUT', `/api/v1/me/sites/rascunho?${selecao}`, {
    headers: comoAdmin,
    payload: { revisaoEsperada: salvo.revisao, conteudo: conteudoEditado, publicado: false, usuarioId: idDaComum },
  })
  const corpoConUsuarioId = corpo<any>(reescrito)
  check(codigo(reescrito) === 200, `salvar com usuarioId estranho no corpo é aceito porque a chave é descartada (${codigo(reescrito)})`)
  check(corpoConUsuarioId.usuarioId === idDaAdministradora, 'a dona do salvamento continua sendo a sessão, não o corpo')
  check(
    codigo(await chamar('PUT', `/api/v1/me/sites/rascunho?${selecao}`, {
      headers: comoAdmin,
      payload: { revisaoEsperada: salvo.revisao, conteudo: conteudoEditado, publicado: false, usuarioId: idDaComum },
    })) === 409,
    'a mesma revisão já gasta devolve 409 antes de qualquer efeito',
  )
  check(
    corpo<any[]>(await chamar('GET', '/api/v1/me/sites', { headers: comoComum })).every((site) => site.endereco !== criado.endereco),
    'o site da administradora não apareceu na conta comum depois da tentativa',
  )

  const publicado = corpo<any>(await chamar('PUT', `/api/v1/me/sites/rascunho?${selecao}`, {
    headers: comoAdmin,
    payload: { revisaoEsperada: corpoConUsuarioId.revisao, conteudo: conteudoEditado, publicado: true },
  }))
  check(publicado.publicado === true, 'publicar põe o site no ar')
  check(
    codigo(await chamar('GET', `/api/v1/sites/${encodeURIComponent(criado.endereco)}`)) === 200,
    'o endereço publicado passa a responder para o visitante',
  )

  // ---- Fidelidade do contrato de resposta do site ----
  // Os schemas 200 das rotas de site são campo a campo, e o Fastify cala o que não está declarado.
  // Um campo fora do contrato é conteúdo perdido: o editor reenvia exatamente o que recebeu. As duas
  // provas abaixo comparam o que a API devolve com fontes que não passaram por schema nenhum — o
  // documento no formato original vem da leitura pública (responde um Buffer pronto) e o declarativo vem do JSON
  // do modelo Studio, que é o material bruto de um site criado pela administradora.
  const documentoFormatoOriginal = corpo<any>(await chamar('GET', '/api/v1/sites/ana')).conteudo
  const siteDaFidelidade = corpo<any>(await chamar('POST', '/api/v1/me/sites', { headers: comoAdmin }))
  const selecaoDaFidelidade = `endereco=${encodeURIComponent(siteDaFidelidade.endereco)}`
  const idaEVolta = corpo<any>(await chamar('PUT', `/api/v1/me/sites/rascunho?${selecaoDaFidelidade}`, {
    headers: comoAdmin,
    payload: { revisaoEsperada: siteDaFidelidade.revisao, conteudo: documentoFormatoOriginal, publicado: false },
  }))
  const perda = (caminhos: string[]) => caminhos.filter((caminho) => caminho.endsWith(': faltando'))
  const noFormatoOriginal = perda(caminhosDivergentes(documentoFormatoOriginal, idaEVolta.conteudo))
  check(
    noFormatoOriginal.length === 0,
    `o portfólio no formato original volta inteiro pelo contrato de resposta (perdido: ${noFormatoOriginal.slice(0, 8).join(' | ') || 'nenhum campo'})`,
  )
  const studio = corpo<any>(await chamar('POST', '/api/v1/me/sites?modelo=studio', { headers: comoAdmin }))
  const noStudio = perda(caminhosDivergentes(modeloStudio, studio.conteudo.website))
  check(
    noStudio.length === 0,
    `o modelo Studio volta inteiro pelo contrato de resposta (perdido: ${noStudio.slice(0, 8).join(' | ') || 'nenhum campo'})`,
  )
  for (const endereco of [siteDaFidelidade.endereco, studio.endereco]) {
    check(
      codigo(await chamar('DELETE', `/api/v1/me/sites/${encodeURIComponent(endereco)}`, { headers: comoAdmin })) === 204,
      `o site usado na prova de fidelidade é apagado (${endereco})`,
    )
  }

  // ---- Telemetria e indicadores ----
  const pagina = publicado.conteudo.website.paginas.find((item: any) => item.visivel !== false)?.id
  const visita = randomUUID()
  const acesso = { id: randomUUID(), visita, tipo: 'acesso', pagina, origem: 'Busca' }
  const rotaDeEventos = `/api/v1/sites/${encodeURIComponent(criado.endereco)}/eventos`
  check(codigo(await chamar('POST', rotaDeEventos, { payload: acesso })) === 204, 'POST eventos registra o acesso')
  check(
    codigo(await chamar('POST', rotaDeEventos, { payload: acesso })) === 204,
    'repetir o mesmo id de evento é aceito sem contar duas vezes',
  )
  check(
    codigo(await chamar('POST', rotaDeEventos, { payload: { ...acesso, id: randomUUID(), origem: 'vindo de um e-mail' } })) === 400,
    'origem fora do contrato devolve 400',
  )

  const desempenho = corpo<any>(await chamar('GET', `/api/v1/me/desempenho?${selecao}&dias=7`, { headers: comoAdmin }))
  check(desempenho.acessos === 1, `o mesmo id de evento não é somado duas vezes (acessos=${desempenho.acessos})`)
  check(desempenho.visitantes === 1, 'a mesma visita conta um visitante')
  check(
    Array.isArray(desempenho.dias) && Array.isArray(desempenho.monitorados) && typeof desempenho.publicado === 'boolean',
    'o resumo devolve dias, componentes monitorados e a flag de publicação',
  )
  check(
    codigo(await chamar('GET', `/api/v1/me/desempenho?${selecao}&dias=7`, { headers: comoComum })) === 404,
    'desempenho de site alheio é tratado como site inexistente',
  )

  // ---- Contato do visitante ----
  const rotaDeContato = `/api/v1/sites/${encodeURIComponent(criado.endereco)}/contato`
  check(
    codigo(await chamar('POST', rotaDeContato, { payload: { nome: 'João da Fumaça', email: 'joao@exemplo.com', mensagem: 'Quero um orçamento.' } })) === 202,
    'POST contato aceita a mensagem do visitante',
  )
  check(
    codigo(await chamar('POST', rotaDeContato, { payload: { nome: 'Robô', email: 'robo@exemplo.com', mensagem: 'Spam', empresa: 'Empresa fantasma' } })) === 202,
    'o campo-armadilha responde 202 igual, sem entregar a armadilha ao robô',
  )

  const contatos = corpo<any>(await chamar('GET', `/api/v1/me/contatos?${selecao}`, { headers: comoAdmin }))
  check(contatos.total === 1, `somente a mensagem legítima foi gravada (total=${contatos.total})`)
  check(contatos.itens[0]?.nome === 'João da Fumaça', 'a dona lê o contato que recebeu')
  check(codigo(await chamar('POST', rotaDeContato, { payload: { nome: 'X' } })) === 400, 'contato sem e-mail nem mensagem devolve 400')

  // ---- Assistente publicado ----
  const conversa = corpo<any>(await chamar('POST', '/api/v1/sites/ana/assistant/messages', {
    payload: { message: 'Do que você trabalha?' },
  }))
  check(typeof conversa.reply === 'string' && conversa.reply.length > 0, 'o assistente público responde com texto')

  // ---- Despublicar, renomear e excluir ----
  const retirado = corpo<any>(await chamar('POST', `/api/v1/me/sites/despublicar?${selecao}`, {
    headers: comoAdmin,
    payload: { revisaoEsperada: publicado.revisao },
  }))
  check(retirado.publicado === false, 'POST despublicar tira o site do ar')
  check(
    codigo(await chamar('GET', `/api/v1/sites/${encodeURIComponent(criado.endereco)}`)) === 404,
    'site despublicado sai da leitura pública',
  )

  const disponibilidade = corpo<any>(await chamar(
    'GET',
    `/api/v1/me/sites/endereco/disponibilidade?desejado=${encodeURIComponent('Site da Fumaça')}&${selecao}`,
    { headers: comoAdmin },
  ))
  check(disponibilidade.disponivel === true, 'a consulta de endereço normaliza o texto e encontra slug livre')
  check(disponibilidade.endereco === 'site-da-fumaca', `o slug gerado é previsível (${disponibilidade.endereco})`)

  const renomeado = corpo<any>(await chamar('PUT', `/api/v1/me/sites/endereco?${selecao}`, {
    headers: comoAdmin,
    payload: { novoEndereco: disponibilidade.endereco },
  }))
  check(renomeado.endereco === disponibilidade.endereco, 'PUT /me/sites/endereco aplica o novo endereço')

  const enderecoReservado = await chamar('PUT', '/api/v1/me/sites/endereco', {
    headers: comoComum,
    payload: { novoEndereco: 'ana' },
  })
  check([400, 404, 409].includes(codigo(enderecoReservado)), `endereço de outra conta não é atribuível (${codigo(enderecoReservado)})`)

  check(
    codigo(await chamar('DELETE', `/api/v1/me/sites/${encodeURIComponent(renomeado.endereco)}`, { headers: comoAdmin })) === 204,
    'DELETE /api/v1/me/sites/{endereco} apaga o site',
  )
  const ultimoSite = await chamar('DELETE', '/api/v1/me/sites/ana', { headers: comoAdmin })
  check(codigo(ultimoSite) === 409 && corpo<any>(ultimoSite).code === 'ULTIMO_SITE', 'a conta nunca fica sem nenhum site')

  // ---- Administração ----
  const usuarios = corpo<any>(await chamar('GET', '/api/v1/admin/usuarios?porPagina=1', { headers: comoAdmin }))
  check(Array.isArray(usuarios.itens) && usuarios.itens.length === 1, `porPagina=1 corta de verdade (${usuarios.itens?.length})`)
  check(usuarios.total === 1 && usuarios.porPagina === 1 && usuarios.totalDePaginas === 1, 'a paginação anuncia o total e o número de páginas')
  // Quem tem papel de administradora não é cliente: fica fora desta lista e tem rota própria.
  check(usuarios.itens[0]?.email === 'fumaca@teste.local', 'a lista traz a conta comum criada na fumaça')
  const buscaDaAdministradora = await chamar('GET', '/api/v1/admin/usuarios?busca=api-smoke@teste.local', { headers: comoAdmin })
  check(codigo(buscaDaAdministradora) === 200 && corpo<any>(buscaDaAdministradora).total === 0, 'a busca não devolve a administradora')
  check(typeof usuarios.contagemPorPlano === 'object', 'a contagem por plano acompanha a lista')
  check(!/senhaHash|tokenHash|codigoHash/.test(JSON.stringify(usuarios)), 'a lista administrativa não expõe credenciais')
  check(
    codigo(await chamar('GET', `/api/v1/admin/usuarios/${usuarios.itens[0].id}`, { headers: comoAdmin })) === 200,
    'GET /api/v1/admin/usuarios/{id} abre a conta',
  )
  const contaInexistente = await chamar('GET', '/api/v1/admin/usuarios/00000000-0000-4000-8000-000000000000', { headers: comoAdmin })
  check(
    [400, 403, 404].includes(codigo(contaInexistente)),
    `GET /api/v1/admin/usuarios/{id} de conta que não existe não abre nada (${codigo(contaInexistente)})`,
  )

  const sitesAdministrados = corpo<any>(await chamar('GET', '/api/v1/admin/sites?porPagina=20', { headers: comoAdmin }))
  check(Array.isArray(sitesAdministrados?.itens) && sitesAdministrados.total >= 1, `GET /api/v1/admin/sites pagina os sites da plataforma (${sitesAdministrados.total})`)
  check(
    sitesAdministrados.itens.every((site: any) => typeof site.endereco === 'string' && typeof site.disponibilidade === 'string'),
    'cada linha administrativa traz endereço e disponibilidade',
  )
  check(!JSON.stringify(sitesAdministrados).includes('"conteudo"'), 'a listagem administrativa não baixa o conteúdo dos sites')
  check(
    sitesAdministrados.itens.some((site: any) => site.endereco === 'ana'),
    'o site da administradora aparece na visão administrativa',
  )
  const publicadoSozinho = corpo<any>(await chamar('GET', '/api/v1/admin/sites?publicacao=publicado', { headers: comoAdmin }))
  check(
    publicadoSozinho.itens.every((site: any) => site.publicado === true) && publicadoSozinho.total <= sitesAdministrados.total,
    'o filtro de publicação corta a lista',
  )
  check(
    codigo(await chamar('GET', '/api/v1/admin/sites?publicacao=tudo', { headers: comoAdmin })) === 400,
    'filtro de publicação fora do enum devolve 400',
  )

  const desempenhoGlobal = corpo<any>(await chamar('GET', '/api/v1/admin/desempenho?dias=7', { headers: comoAdmin }))
  check(
    typeof desempenhoGlobal.totalSites === 'number' && Array.isArray(desempenhoGlobal.sites),
    'o resumo administrativo traz contadores e o seletor de sites',
  )

  const sessoes = corpo<any>(await chamar('GET', '/api/v1/auth/sessions', { headers: comoComum }))
  check(Array.isArray(sessoes?.sessoes ?? sessoes), 'cada conta lista as próprias sessões')

  check(codigo(await chamar('POST', '/api/v1/auth/logout', { headers: comoComum })) === 204, 'POST /api/v1/auth/logout retorna 204')
  check(codigo(await chamar('GET', '/api/v1/auth/me', { headers: comoComum })) === 401, 'a sessão revogada deixa de validar')

  console.log('')
  console.log(`API_SMOKE_OK | checks=${checks} | operacoes=${operacoes.size}`)
} finally {
  await app.close()
}
