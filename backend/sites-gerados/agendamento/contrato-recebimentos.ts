/** Registro manual do negócio, independente das assinaturas do Prumo. Valores em centavos. */
export const modalidadesRecebimento = ['pix','credito','debito','dinheiro'] as const
export type ModalidadeRecebimento = typeof modalidadesRecebimento[number]
export const rotuloRecebimento: Record<ModalidadeRecebimento,string> = {pix:'Pix',credito:'Cartão de crédito',debito:'Cartão de débito',dinheiro:'Dinheiro'}
export interface DestinoPix { titular:string; chave:string }
export interface ConfigRecebimentos {
 antecipado?:boolean
 profissionalConfirma?:boolean
 comprovantePix?:'opcional'|'obrigatorio'|'nenhum'
 modalidades:ModalidadeRecebimento[]
 destino:'estabelecimento'|'profissional'
 diretoAutorizado:boolean
 pix:DestinoPix
 profissionais:{id:string;pix:DestinoPix;comissaoBps:number|null}[]
}
export interface RecebimentoConfirmado {
 id:string; reservaId:string; profissionalId:string; servicoId:string
 modalidade:ModalidadeRecebimento; valorCentavos:number; destino:ConfigRecebimentos['destino']
 comissaoBps:number|null; profissionalCentavos:number|null; estabelecimentoCentavos:number|null
 confirmadoEm:number; confirmadoPor:string
 comprovanteId?:string|null; conferidoNoRecebedor?:true
 canceladoEm?:number; canceladoPor?:string; motivoCancelamento?:string
}
export interface ComprovantePrivado {id:string;formato:'image/jpeg'|'image/png';conteudo:string;enviadoEm:number}
export interface RecebimentoPublico {
 comprovantePix?:ConfigRecebimentos['comprovantePix']; comprovanteEnviado?:boolean
 antecipado?:boolean
 momento?:'agora'|'atendimento'
 modalidades:ModalidadeRecebimento[]; pix?:DestinoPix
 confirmado?:{modalidade:ModalidadeRecebimento;valorCentavos:number;confirmadoEm:number}
}
export const configRecebimentosVazia = ():ConfigRecebimentos => ({modalidades:[],destino:'estabelecimento',diretoAutorizado:false,pix:{titular:'',chave:''},profissionais:[]})
