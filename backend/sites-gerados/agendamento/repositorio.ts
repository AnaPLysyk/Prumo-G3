import type { Pool } from 'pg'
import type { Reserva, Aviso, Evento, Papel } from './fluxo.js'
import type { AcessoConversa } from './acesso-conversa.js'

export interface RegistroReserva {
 reserva: Reserva
 acesso: AcessoConversa
 nome: string
 telefone: string
 servicoId: string
}
export interface RegistroEvento {
 reservaId:string; revisao:number; evento:Evento; papel:Papel; em:number; profissionalId?:string; texto?:string; minutos?:number
}
export interface AvisoPersistido extends Aviso {
 situacao:'pendente'|'enviando'|'bloqueado'|'aceito'|'falha'|'incerto'|'cancelado'
 tentativa?:string; reservadoEm?:number; idProvedor?:string; motivo?:string
 entrega?:{status:'sent'|'delivered'|'read'|'failed';em:number}
}
export interface EstadoAgenda {
 vagasLiberadas?: {profissionalId:string;inicio:number;fim:number}[]
 configPrivada?: import('./gestao.js').ConfigPrivadaAgenda
 configRecebimentos?: import('../../../frontend/sites-gerados/componentes/agendamento/agendamento.js').ConfigRecebimentos
 recebimentos?: import('../../../frontend/sites-gerados/componentes/agendamento/agendamento.js').RecebimentoConfirmado[]
 reservas:RegistroReserva[]
 eventos:RegistroEvento[]
 avisos:AvisoPersistido[]
}
const vazio=():EstadoAgenda=>({reservas:[],eventos:[],avisos:[]})
export interface RepositorioAgenda {
 ler(siteId:string):Promise<EstadoAgenda>
 alterar<T>(siteId:string,operacao:(agenda:EstadoAgenda)=>T):Promise<T>
}
export class AgendaMemoria implements RepositorioAgenda {
 private dados=new Map<string,EstadoAgenda>()
 async ler(siteId:string){return structuredClone(this.dados.get(siteId)??vazio())}
 async alterar<T>(siteId:string,operacao:(agenda:EstadoAgenda)=>T){
  // Callback síncrono: nenhuma suspensão entre leitura, validação e commit.
  const copia=structuredClone(this.dados.get(siteId)??vazio())
  const resultado=operacao(copia)
  this.dados.set(siteId,copia)
  return structuredClone(resultado)
 }
}
export class AgendaPostgres implements RepositorioAgenda {
 constructor(private pool:Pool){}
 async ler(siteId:string){
  const r=await this.pool.query('SELECT dados FROM agendas_atendimento WHERE portfolio_id=$1',[siteId])
  return (r.rows[0]?.dados??vazio()) as EstadoAgenda
 }
 async alterar<T>(siteId:string,operacao:(agenda:EstadoAgenda)=>T){
  const c=await this.pool.connect()
  try{
   await c.query('BEGIN')
   await c.query('INSERT INTO agendas_atendimento (portfolio_id) VALUES ($1) ON CONFLICT DO NOTHING',[siteId])
   const r=await c.query('SELECT dados FROM agendas_atendimento WHERE portfolio_id=$1 FOR UPDATE',[siteId])
   const agenda=r.rows[0].dados as EstadoAgenda
   const resultado=operacao(agenda)
   await c.query('UPDATE agendas_atendimento SET dados=$2::jsonb, atualizado_em=NOW() WHERE portfolio_id=$1',[siteId,JSON.stringify(agenda)])
   await c.query('COMMIT')
   return resultado
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }
}
