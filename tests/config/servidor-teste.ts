import { buildApp } from '../../backend/compartilhado/aplicacao.js'
import { RepositorioPlataformaEmMemoria } from '../../backend/compartilhado/banco/repositorio-plataforma.js'
import { config } from '../../backend/compartilhado/configuracao.js'
import { createHash } from 'node:crypto'

// Nos E2E cada teste cadastra a própria conta. O limite real de envios de e-mail (40 por hora no total) protege o
// custo em produção e é coberto pelos testes unitários; aqui ele só derrubaria a suíte em cascata. Por isso este
// repositório não registra os envios, e o limite nunca é atingido.
class RepositorioDosTestes extends RepositorioPlataformaEmMemoria {
  async registrarEventoEnvioEmail() {}
}

// Os testes que não tratam de planos publicam livremente; com E2E_COM_ASSINATURA=1 vale a regra real
// (publicar exige assinatura ou cortesia), usada pelos testes de assinatura.
const repositorio = new RepositorioDosTestes()
const app = await buildApp({
  repositorioPlataforma: repositorio,
  agendaPiloto: process.env.E2E_AGENDA_REAL === '1',
  distParaTeste: process.env.G3_DIST_TESTE || undefined,
  publicacaoSemAssinatura: process.env.E2E_COM_ASSINATURA !== '1',
  autenticacao: {
    enviadorEmail: {
      estaConfigurado: () => true,
      enviar: async () => ({}),
    },
    gerarCodigo: () => '123456',
  },
})

// Fixture exclusivamente local: segredo público de teste, nunca uma conta real.
if (process.env.E2E_MFA_ADMIN === '1') {
  if (process.env.NODE_ENV !== 'test' || process.env.DATABASE_URL) throw new Error('MFA de teste exige ambiente descartável.')
  const admin = await repositorio.buscarUsuarioPorEmail(config.adminEmail ?? '')
  if (!admin) throw new Error('Fixture administrativa não encontrada.')
  process.env.AUTH_MFA_ADMIN_SEGREDOS = JSON.stringify({ [admin.id]: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' })
  process.env.AUTH_MFA_ADMIN_RECUPERACAO_HASHES = JSON.stringify({ [admin.id]: [createHash('sha256').update('a1'.repeat(16)).digest('hex')] })
  process.env.AUTH_MFA_ADMIN_OBRIGATORIA = 'true'
}

// Semeadura automática do site Gunzel Barber para validação local (sem banco de produção).
// Importa as mídias da pasta midias-gunzel/ e cria o site completo com fotos e vídeos.
if (process.env.NODE_ENV === 'test' && !process.env.DATABASE_URL) {
  try {
    const { randomUUID } = await import('node:crypto')
    const { criarHashSenha } = await import('../../backend/plataforma/autenticacao/servico-autenticacao.js')
    const { criarPortfolioInicialEmBranco } = await import('../../backend/sites-gerados/modelos-e-exemplos/semente-portfolio.js')
    const { criarPortfolioInicial } = await import('../../backend/compartilhado/banco/repositorio-plataforma.js')
    const { semearClienteEmDemonstracao } = await import('../../backend/sites-gerados/modelos-e-exemplos/semear-cliente-demonstracao.js')
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const { createHash } = await import('node:crypto')
    const { identificarMidia } = await import('../../backend/sites-gerados/midia/identificar-midia.js')

    // Cria a administradora padrão (ana@ana.com / dev123) se não existir.
    const adminEmail = config.adminEmail ?? 'ana@ana.com'
    const adminExistente = await repositorio.buscarUsuarioPorEmail(adminEmail)
    if (!adminExistente) {
      const admin = {
        id: randomUUID(),
        nome: 'Ana Paula de Lima Lysyk',
        email: adminEmail,
        senhaHash: await criarHashSenha('dev123'),
        emailVerificado: true,
        papel: 'administradora' as const,
        status: 'ativo' as const,
        criadoEm: new Date().toISOString(),
      }
      await repositorio.criarUsuarioComPortfolio(admin, criarPortfolioInicial(admin.id, 'ana', criarPortfolioInicialEmBranco()))
      console.log('✅ Administradora criada (ana@ana.com / dev123)')
    }

    // Importa as mídias da pasta midias-gunzel/ diretamente (sem usar importarMidiasDeModelo).
    const pastaDaColecao = join(process.cwd(), 'backend', 'sites-gerados', 'modelos-e-exemplos', 'midias-gunzel')
    const catalogoPath = join(pastaDaColecao, 'catalogo.json')
    console.log(`📁 Caminho do catálogo: ${catalogoPath}`)
    const catalogo = JSON.parse(await readFile(catalogoPath, 'utf8')) as Array<{
      arquivo: string; grupo: string; nome: string; descricao: string; origem?: string
    }>
    let gravadas = 0
    for (const [ordem, item] of catalogo.entries()) {
      const conteudo = await readFile(join(pastaDaColecao, item.arquivo))
      const identificada = identificarMidia(conteudo)
      if (!identificada) throw new Error(`${item.arquivo}: conteúdo não reconhecido como foto ou vídeo.`)
      await repositorio.salvarMidiaDeModelo({
        modelo: 'gunzel',
        ordem,
        arquivo: item.arquivo,
        grupo: item.grupo,
        nome: item.nome,
        descricao: item.descricao ?? '',
        fonte: item.origem ?? '',
        formato: identificada.formato,
        categoria: identificada.categoria,
        bytes: conteudo.length,
        largura: identificada.largura,
        altura: identificada.altura,
        duracaoMs: identificada.duracaoMs,
        sha256: createHash('sha256').update(conteudo).digest('hex'),
        conteudo,
      })
      gravadas += 1
    }
    console.log(`✅ Coleção gunzel: ${gravadas} de ${catalogo.length} mídias carregadas`)

    // Cria o usuário Gunzel e semeia o site com as mídias.
    await semearClienteEmDemonstracao(repositorio, {
      email: 'gunzel@exemplo.com',
      nome: 'Gunzel Barber',
      senha: 'dev123456',
      modelo: 'gunzel',
      justificativa: 'Semeadura automática para validação local',
    })
    console.log('✅ Site Gunzel Barber semeado com mídias')
  } catch (erro) {
    console.warn('⚠️ Semeadura do Gunzel falhou:', erro instanceof Error ? erro.message : erro)
  }
}

await app.listen({ host: config.host, port: config.port })
