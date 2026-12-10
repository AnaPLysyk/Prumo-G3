export const TIPOS_IA = ['titulo','texto','cartao','grade','lista','tabela','faq','indicadores','grafico','linha-do-tempo'] as const
export type ModoGeracao = 'componente' | 'site'
export interface ElementoGerado { tipo: typeof TIPOS_IA[number]; titulo: string; texto: string; itens: string[] }
export interface PlanoGerado { titulo: string; corFundo: string; corTexto: string; corDestaque: string; paginas: { titulo: string; secoes: { titulo: string; elementos: ElementoGerado[] }[] }[] }
const objeto = (v: unknown, chaves: string[]): v is Record<string, unknown> => !!v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).length===chaves.length && chaves.every(k=>Object.hasOwn(v,k))
const texto = (v: unknown, max: number, min=0): v is string => typeof v==='string' && v.length<=max && v.trim().length>=min
const cor = (v: unknown) => typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v)
const lista = (v: unknown,min:number,max:number): v is unknown[] => Array.isArray(v)&&v.length>=min&&v.length<=max
export function validarPlanoGerado(v: unknown, modo: ModoGeracao): v is PlanoGerado {
 if(!objeto(v,['titulo','corFundo','corTexto','corDestaque','paginas'])||!texto(v.titulo,100,1)||!cor(v.corFundo)||!cor(v.corTexto)||!cor(v.corDestaque)||!lista(v.paginas,1,4))return false
 let total=0
 for(const p of v.paginas){
  if(!objeto(p,['titulo','secoes'])||!texto(p.titulo,80,1)||!lista(p.secoes,1,8))return false
  for(const s of p.secoes){
   if(!objeto(s,['titulo','elementos'])||!texto(s.titulo,100,1)||!lista(s.elementos,1,8))return false
   for(const e of s.elementos){
    if(!objeto(e,['tipo','titulo','texto','itens'])||!(TIPOS_IA as readonly unknown[]).includes(e.tipo)||!texto(e.titulo,150)||!texto(e.texto,1500)||!lista(e.itens,0,12)||!e.itens.every(i=>texto(i,300)))return false
    total++
   }
  }
 }
 return total<=64&&(modo==='site'||(v.paginas.length===1&&total===1))
}
