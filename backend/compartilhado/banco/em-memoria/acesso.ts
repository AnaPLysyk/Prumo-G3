import type { PapelUsuario, DesafioCodigoAutenticacao, EventoEnvioEmail, FiltroEventosEnvioEmail, SessaoUsuario, TipoCodigoAutenticacao } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { copiar } from '../apoio-do-repositorio.js'
import { type EstadoEmMemoria, RETENCAO_TENTATIVAS_MS, RETENCAO_EVENTOS_ENVIO_MS } from './estado.js'

// Acesso: sessões, códigos enviados por e-mail e limites de tentativa.
export function acessoEmMemoria(armazem: EstadoEmMemoria, repo: RepositorioPlataforma) {
  return {
  async criarSessao(sessao: SessaoUsuario) {
      armazem.sessoes.set(sessao.id, copiar({ ...sessao, criadoEm: sessao.criadoEm ?? new Date().toISOString() }))
    },
  
  async sessaoAtiva(sessaoId: string, usuarioId: string, papel: PapelUsuario) {
      const usuario = armazem.usuarios.get(usuarioId)
      const sessao = armazem.sessoes.get(sessaoId)
      return Boolean(
        usuario?.status === 'ativo' && usuario.papel === papel &&
          sessao &&
          sessao.usuarioId === usuarioId &&
          !sessao.encerradaEm &&
          new Date(sessao.expiraEm).getTime() > Date.now(),
      )
    },
  
  async listarSessoes(usuarioId: string) {
      return [...armazem.sessoes.values()]
        .filter((sessao) => sessao.usuarioId === usuarioId && !sessao.encerradaEm && new Date(sessao.expiraEm).getTime() > Date.now())
        .sort((a, b) => (b.criadoEm ?? '').localeCompare(a.criadoEm ?? ''))
        .map(copiar)
    },
  
  async encerrarSessao(sessaoId: string, usuarioId: string) {
      const sessao = armazem.sessoes.get(sessaoId)
      if (sessao?.usuarioId === usuarioId) {
        armazem.sessoes.set(sessaoId, { ...sessao, encerradaEm: new Date().toISOString() })
      }
    },
  
  async encerrarSessoesDoUsuario(usuarioId: string) {
      for (const [id, sessao] of armazem.sessoes) {
        if (sessao.usuarioId === usuarioId && !sessao.encerradaEm) {
          armazem.sessoes.set(id, { ...sessao, encerradaEm: new Date().toISOString() })
        }
      }
    },
  
  async criarCodigoAutenticacao(desafio: DesafioCodigoAutenticacao) {
      for (const [chave, atual] of armazem.codigos) {
        if (new Date(atual.expiraEm).getTime() <= Date.now()) armazem.codigos.delete(chave)
      }
      const chave = `${desafio.email}:${desafio.tipo}`
      const atual = armazem.codigos.get(chave)
      if (atual && Date.now() - new Date(atual.criadoEm).getTime() < 60_000) return false
      armazem.codigos.set(chave, { ...copiar(desafio), tentativas: 0, criadoEm: new Date().toISOString(), consumido: false })
      return true
    },
  
  async verificarCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao, codigoHash: string) {
      const chave = `${email}:${tipo}`
      const desafio = armazem.codigos.get(chave)
      if (!desafio || desafio.consumido || new Date(desafio.expiraEm).getTime() <= Date.now() || desafio.tentativas >= 5) {
        return { valido: false }
      }
      desafio.tentativas += 1
      if (desafio.codigoHash !== codigoHash) return { valido: false }
      desafio.consumido = true
      return { valido: true, dados: copiar(desafio.dados) }
    },
  
  async redefinirSenhaComCodigo(email: string, codigoHash: string, senhaHash: string) {
      const desafio = armazem.codigos.get(`${email}:redefinir_senha`)
      if (!desafio || desafio.consumido || new Date(desafio.expiraEm).getTime() <= Date.now() || desafio.tentativas >= 5) {
        return undefined
      }
  
      desafio.tentativas += 1
      if (desafio.codigoHash !== codigoHash) return undefined
      desafio.consumido = true
  
      const usuario = [...armazem.usuarios.values()].find(
        (item) => item.email === email && item.status === 'ativo' && item.emailVerificado !== false,
      )
      if (!usuario) return undefined
  
      armazem.usuarios.set(usuario.id, { ...usuario, senhaHash })
      for (const [id, sessao] of armazem.sessoes) {
        if (sessao.usuarioId === usuario.id && !sessao.encerradaEm) {
          armazem.sessoes.set(id, { ...sessao, encerradaEm: new Date().toISOString() })
        }
      }
      return usuario.email
    },
  
  async removerCodigoAutenticacao(email: string, tipo: TipoCodigoAutenticacao) {
      armazem.codigos.delete(`${email}:${tipo}`)
    },
  
  async registrarTentativaAutenticacao(chave: string) {
      const agora = Date.now()
      const recentes = (armazem.tentativasAutenticacao.get(chave) ?? []).filter(
        (instante) => agora - instante < RETENCAO_TENTATIVAS_MS,
      )
      recentes.push(agora)
      armazem.tentativasAutenticacao.set(chave, recentes)
    },
  
  async contarTentativasAutenticacao(chave: string, janelaMs: number) {
      const agora = Date.now()
      return (armazem.tentativasAutenticacao.get(chave) ?? []).filter((instante) => agora - instante < janelaMs).length
    },
  
  async limparTentativasAutenticacao(chave: string) {
      armazem.tentativasAutenticacao.delete(chave)
    },
  
  async registrarEventoEnvioEmail(evento: EventoEnvioEmail) {
      const agora = Date.now()
      armazem.eventosEnvioEmail = armazem.eventosEnvioEmail.filter(
        (item) => agora - item.criadoEm < RETENCAO_EVENTOS_ENVIO_MS,
      )
      armazem.eventosEnvioEmail.push({ ...copiar(evento), criadoEm: agora })
    },
  
  async contarEventosEnvioEmail(filtro: FiltroEventosEnvioEmail) {
      const desde = new Date(filtro.desde).getTime()
      return armazem.eventosEnvioEmail.filter((item) =>
        item.criadoEm > desde &&
        (!filtro.emailHash || item.emailHash === filtro.emailHash) &&
        (!filtro.ipHash || item.ipHash === filtro.ipHash),
      ).length
    },
  }
}
