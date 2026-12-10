import type { IntervaloSite } from '../../../sites-gerados/monitoramento/desempenho-periodo.js'
import { resumirEventos, type EventoSite } from '../../../sites-gerados/monitoramento/desempenho-tipos.js'
import type { FiltroContatos, MensagemContato } from '../../contratos.js'
import type { RepositorioPlataforma } from '../contrato-do-repositorio.js'
import { copiar } from '../apoio-do-repositorio.js'
import type { EstadoEmMemoria } from './estado.js'

// Atividade dos sites: acessos medidos e mensagens do formulário de contato.
export function atividadeDosSitesEmMemoria(armazem: EstadoEmMemoria, repo: RepositorioPlataforma) {
  return {
  async registrarEventoSite(e:EventoSite){if(!armazem.portfolios.has(e.portfolioId))return;const chave=e.portfolioId+":"+e.id;if(armazem.eventosSite.has(chave))return;armazem.eventosSite.set(chave,e)},
  
  async resumoEventoSite(ids:string[],intervalos:IntervaloSite[],detalhes:boolean,limiteRegistros=100){const conjunto=new Set(ids);return resumirEventos([...armazem.eventosSite.values()].filter(e=>conjunto.has(e.portfolioId)&&intervalos.some(i=>e.criadoEm>=i.inicio&&e.criadoEm<i.fim)),detalhes,limiteRegistros,intervalos)},
  
  async criarContato(contato: MensagemContato) {
      armazem.contatos.set(contato.id, copiar(contato))
    },
  
  async buscarContato(id: string) {
      const contato = armazem.contatos.get(id)
      return contato ? copiar(contato) : undefined
    },
  
  async listarContatos(portfolioId: string, limite: number, deslocamento: number) {
      const todos = [...armazem.contatos.values()]
        .filter((contato) => contato.portfolioId === portfolioId)
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
      return { itens: todos.slice(deslocamento, deslocamento + limite).map(copiar), total: todos.length }
    },
  
  async contarContatos(filtro: FiltroContatos) {
      const desde = new Date(filtro.desde).getTime()
      return [...armazem.contatos.values()].filter((contato) =>
        new Date(contato.criadaEm).getTime() > desde &&
        (!filtro.portfolioId || contato.portfolioId === filtro.portfolioId) &&
        (!filtro.ipHash || contato.ipHash === filtro.ipHash) &&
        (!filtro.apenasComAviso || contato.avisoEnviado),
      ).length
    },
  
  async definirContatoLido(id: string, lida: boolean) {
      const contato = armazem.contatos.get(id)
      if (!contato) return undefined
      contato.lidaEm = lida ? (contato.lidaEm ?? new Date().toISOString()) : undefined
      return copiar(contato)
    },
  
  async marcarAvisoDeContatoEnviado(id: string) {
      const contato = armazem.contatos.get(id)
      if (contato) contato.avisoEnviado = true
    },
  }
}
