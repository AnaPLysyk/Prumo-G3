export interface Missao { id: number; titulo: string; pontos: number }

export function lerMissoes(itens: string[]): Missao[] {
  return itens.slice(0,100).flatMap((linha,indice)=>{
    const partes=linha.split('|')
    const titulo=(partes[0]??'').trim()
    const bruto=(partes[1]??'').trim()
    const pontos=Number(bruto)
    return titulo&&/^\d{1,4}$/.test(bruto)&&Number.isInteger(pontos)&&pontos>=1&&pontos<=1000
      ? [{id:indice,titulo,pontos}] : []
  })
}
export function concluirMissao(missoes: Missao[], concluidas: number[], id: number): number[] {
  if(concluidas.includes(id)||!missoes.some(m=>m.id===id))return concluidas
  return [...concluidas,id]
}
export function progressoMissoes(missoes: Missao[], concluidas: number[]) {
  const feitas=missoes.filter(m=>concluidas.includes(m.id))
  return {pontos:feitas.reduce((n,m)=>n+m.pontos,0),maximo:missoes.reduce((n,m)=>n+m.pontos,0),feitas:feitas.length,total:missoes.length,conquista:missoes.length>0&&feitas.length===missoes.length}
}

export interface Desafio extends Missao {pergunta?:string;resposta?:string;opcoes?:string[]}
export function lerDesafios(itens:string[]):Desafio[]{
 return lerMissoes(itens).flatMap(m=>{
  const [, ,pergunta='',resposta='',...outras]=itens[m.id].split('|').map(s=>s.trim())
  if(!pergunta&&!resposta)return [m]
  if(!pergunta||!resposta)return []
  const opcoes=[...new Set([resposta,...outras.filter(Boolean)])].slice(0,5)
  // Alterna a posição da opção correta sem alterar a ordem entre renderizações.
  if(opcoes.length>1){const n=(m.id+1)%opcoes.length;opcoes.push(...opcoes.splice(0,n))}
  return [{...m,pergunta,resposta,opcoes:opcoes.length>1?opcoes:undefined}]
 })
}
export const respostaCorreta=(d:Desafio,v:string)=>Boolean(d.resposta&&d.resposta.trim().normalize('NFC').toLocaleLowerCase()===v.trim().normalize('NFC').toLocaleLowerCase())
export function nivelDaJornada(pontos:number,maximo:number){
 const p=maximo>0?pontos/maximo:0
 return p>=1?'Mestre':p>=.75?'Avançado':p>=.4?'Explorador':'Iniciante'
}
export function chaveDeProgresso(endereco:string,componenteId:string,itens:string[]){
 // Uma versão diferente da jornada não reutiliza conclusões antigas.
 let hash=2166136261
 for(const c of JSON.stringify(itens)){hash=Math.imul(hash^c.charCodeAt(0),16777619)}
 return 'prumo-jornada:'+encodeURIComponent(endereco)+':'+encodeURIComponent(componenteId)+':'+(hash>>>0).toString(36)
}
export function validarProgresso(v:unknown,missoes:Missao[]):number[]{
 return Array.isArray(v)?[...new Set(v.filter(n=>Number.isInteger(n)&&missoes.some(m=>m.id===n)))]:[]
}
