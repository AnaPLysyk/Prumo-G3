import type { RegraComunicacaoComercial, Usuario } from '../../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../../compartilhado/banco/repositorio-plataforma.js'

export const regrasPadrao = (): RegraComunicacaoComercial[] => [
  {evento:'boas-vindas',email:false,painel:false,dias:[],assunto:'Bem-vindo ao Prumo G3, {{nome}}!',mensagem:'Crie seu primeiro site, explore os modelos e publique quando estiver pronto.'},
  {evento:'trial-vencendo',email:true,painel:false,dias:[1,3,7],assunto:'Seu período gratuito termina em {{dias}} dia(s)',mensagem:'Olá, {{nome}}. Seu período gratuito termina em {{vencimento}}. Para manter seus sites no ar, consulte Minha assinatura. Seus rascunhos continuam guardados.'},
  {evento:'assinatura-vencendo',email:true,painel:false,dias:[1,3,7],assunto:'Sua assinatura vence em {{dias}} dia(s)',mensagem:'Olá, {{nome}}. Seu plano {{plano}} vence em {{vencimento}}. Consulte Minha assinatura para renovar seu acesso.'},
  {evento:'assinatura-vencida',email:false,painel:false,dias:[1,3,7],assunto:'Seu acesso ao Prumo precisa ser regularizado',mensagem:'Olá, {{nome}}. Seu acesso venceu em {{vencimento}}. Consulte Minha assinatura para regularizar seu acesso. Seus rascunhos e endereços continuam guardados.'},
  {evento:'pagamento-confirmado',email:true,painel:false,dias:[],assunto:'Seu pagamento foi confirmado',mensagem:'Olá, {{nome}}. Confirmamos seu pagamento de {{valor}}. Seu acesso ao Prumo está disponível até {{vencimento}}.'},
]
export const carregarRegras = async (repo:RepositorioPlataforma) => await repo.buscarComunicacoes() ?? regrasPadrao()
export const variaveisComerciais = ['nome','plano','dias','vencimento','valor'] as const
export type VariaveisComerciais = Partial<Record<typeof variaveisComerciais[number],string>>
export function mensagemComercial(regra:RegraComunicacaoComercial,usuario:Pick<Usuario,'nome'>,variaveis:VariaveisComerciais={}){
  const valores:VariaveisComerciais={...variaveis,nome:usuario.nome}
  const substituir=(texto:string)=>texto.replace(/\{\{(\w+)\}\}/g,(_,chave:string)=>valores[chave as keyof VariaveisComerciais]??'—')
  const assunto=substituir(regra.assunto).replace(/[\r\n]+/g,' ').slice(0,160)
  return {assunto,titulo:assunto,texto:substituir(regra.mensagem)}
}
export const dataComercial=(iso?:string)=>iso?new Date(iso).toLocaleDateString('pt-BR',{timeZone:'UTC'}):'—'
export const valorComercial=(centavos?:number)=>typeof centavos==='number'?(centavos/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—'
