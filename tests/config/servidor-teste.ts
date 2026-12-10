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

await app.listen({ host: config.host, port: config.port })
