import {writeFileSync} from 'node:fs'
import {TIPOS_DE_SITE,MODELOS_DE_SITE,TIPOS_DE_COMPONENTE,criarSite,estilosDoTipo,todosOsComponentes} from '../../../sites-gerados/documento-do-site/modelo-site'
import {criarSitePortfolioProfissional,criarSiteDaAna} from '../../../sites-gerados/modelos/modelo-portfolio-profissional'
import {criarSiteG3Institucional} from '../../../sites-gerados/modelos/modelo-g3-institucional'
import {criarSiteAcaiDaThais} from '../../../sites-gerados/modelos/modelo-acai-da-thais'
import {criarSiteMvpAcai} from '../../../sites-gerados/modelos/modelo-mvp-acai'
import {criarSitePrumoG3} from '../../../sites-gerados/modelos/modelo-prumo-g3'
import {receitaDeSecao,receitaDeAparencia,receitaDeElemento} from './inventario-da-biblioteca'
import {ROTULO_COMPONENTE,SECOES_PRONTAS,CATEGORIAS_DE_COMPONENTES} from './catalogo-de-componentes'
const fontes=TIPOS_DE_SITE.filter(t=>t!=='branco').flatMap(tipo=>{
 const modelo=MODELOS_DE_SITE[tipo]
 const segmentos=modelo.segmentos.length?modelo.segmentos:[{valor:'',rotulo:modelo.rotulo}]
 return segmentos.map(seg=>({nome:modelo.rotulo+' · '+seg.rotulo,site:criarSite(tipo,seg.valor),grupo:modelo.rotulo}))
})
fontes.push(...[
 {nome:'Portfólio profissional',site:criarSitePortfolioProfissional(),grupo:'Portfólio'},
 {nome:'Portfólio editorial',site:criarSiteDaAna(),grupo:'Portfólio'},
 {nome:'G3 institucional',site:criarSiteG3Institucional(),grupo:'Institucional'},
 {nome:'G3 Studio',site:criarSitePrumoG3(),grupo:'Software'},
 {nome:'Cardápio imersivo',site:criarSiteAcaiDaThais(),grupo:'Cardápio'},
 {nome:'Cardápio comercial',site:criarSiteMvpAcai(),grupo:'Cardápio'}
])
const serial=(v:unknown)=>JSON.stringify(v,function(k,x){return k==='id'&&(Array.isArray(this.componentes)||(typeof this.tipo==='string'&&Array.isArray(this.itens)))?undefined:x})
const secoes=new Map<string,any>(),elementos=new Map<string,any>(),aparencias=new Map<string,any>()
const adicionar=(map:Map<string,any>,assinatura:string,item:any)=>{
 const existente=map.get(assinatura)
 if(existente){if(!existente.fontes.includes(item.fontes[0]))existente.fontes.push(item.fontes[0]);return}
 map.set(assinatura,{...item,chave:'receita-'+map.size})
}
const mapa=fontes.map(({nome,site,grupo})=>{
 const ss=site.paginas.flatMap(p=>p.secoes),cs=ss.flatMap(s=>todosOsComponentes(s.componentes))
 for(const s of ss){
  const r=receitaDeSecao(s)
  adicionar(secoes,serial(r),{rotulo:s.titulo||'Seção '+(ss.indexOf(s)+1),grupo,fontes:[nome],receita:JSON.parse(serial(r))})
 }
 for(const c of cs){
  const r=receitaDeElemento(c)
  adicionar(elementos,serial(r),{rotulo:ROTULO_COMPONENTE[c.tipo],grupo:ROTULO_COMPONENTE[c.tipo],fontes:[nome],receita:JSON.parse(serial(r))})
 }
 const a=receitaDeAparencia(site.aparencia)
 adicionar(aparencias,serial(a),{rotulo:nome,grupo,fontes:[nome],receita:a})
 return {nome,secoes:ss.length,elementos:cs.length,tipos:[...new Set(cs.map(c=>c.tipo))],camadas:['cabeçalho','rodapé','fundo',...(site.aparencia.fragmentos?.ativo?['partículas']:[])],aparencia:aparencias.get(serial(a)).chave,paginas:site.paginas.map(p=>({nome:p.titulo,slug:p.slug,secoes:p.secoes.map((sec,ordem)=>({ordem:ordem+1,nome:sec.titulo,receita:secoes.get(serial(receitaDeSecao(sec))).chave,elementos:todosOsComponentes(sec.componentes).map((c,i)=>({ordem:i+1,tipo:c.tipo,receita:elementos.get(serial(receitaDeElemento(c))).chave,estilo:Object.keys(c.estilo??{}),filhos:c.filhos?.length??0}))}))}))}
})
for(const tipo of TIPOS_DE_SITE.filter(t=>t!=='branco')){
 for(const estilo of estilosDoTipo(tipo)){
  const a=receitaDeAparencia(criarSite(tipo,'','',estilo.chave).aparencia)
  adicionar(aparencias,serial(a),{rotulo:MODELOS_DE_SITE[tipo].rotulo+' · '+estilo.rotulo,grupo:MODELOS_DE_SITE[tipo].rotulo,fontes:['Estilos iniciais'],receita:a})
 }
}
const dados={secoes:[...secoes.values()],elementos:[...elementos.values()],aparencias:[...aparencias.values()]}
writeFileSync('frontend/sites-gerados/modelos/receitas-dos-modelos.json',JSON.stringify(dados,null,2)+'\n')
const tiposCatalogados=new Set(CATEGORIAS_DE_COMPONENTES.flatMap(x=>x.tipos))
const relatorio={modelos:mapa.length,secoes:mapa.reduce((n,x)=>n+x.secoes,0),elementos:mapa.reduce((n,x)=>n+x.elementos,0),tiposNativos:TIPOS_DE_COMPONENTE.length,tiposAusentes:TIPOS_DE_COMPONENTE.filter(t=>!tiposCatalogados.has(t)),secoesProntas:SECOES_PRONTAS.length,receitas:{secoes:secoes.size,elementos:elementos.size,aparencias:aparencias.size},fontes:mapa}
writeFileSync('docs/gerados/inventario-modelos-editor.json',JSON.stringify(relatorio,null,2)+'\n')
console.log(JSON.stringify({...relatorio,fontes:undefined},null,2))
