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
    const { importarMidiasDeModelo } = await import('../../backend/sites-gerados/modelos-e-exemplos/importar-midias-de-modelo.js')
    const pastaDaColecao = 'C:/Users/DELL/projetos-github/Prumo-G3/backend/sites-gerados/modelos-e-exemplos/midias-gunzel'
    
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
    
    // Importa as mídias da pasta midias-gunzel/ para o repositório em memória.
    console.log(`📁 Caminho da coleção: ${pastaDaColecao}`)
    const colecao = await importarMidiasDeModelo(pastaDaColecao, 'gunzel', repositorio)
    console.log(`✅ Coleção gunzel: ${colecao.gravadas} de ${colecao.total} mídias carregadas`)
    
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
