import {useState,useEffect} from 'react'
import type {Edicao} from '../EditorDeSite'
import {idNovo,criarComponente} from '../../../sites-gerados/documento-do-site/modelo-site'
import {TIPOS_COM_COLECAO,linhasDaColecao} from '../../../sites-gerados/documento-do-site/colecoes-do-site'
import {inserirReceitasEmLote} from '../biblioteca/insercao-da-biblioteca'
export default function PainelDeColecoes({edicao}:{edicao:Edicao}){
 const [aberta,setAberta]=useState(false),[id,setId]=useState(''),[nome,setNome]=useState(''),[texto,setTexto]=useState(''),[aviso,setAviso]=useState('')
 const colecoes=edicao.site.colecoes??[],atual=colecoes.find(c=>c.id===id)
 const comp=edicao.componente
 const linhasSalvas=atual?.itens.join('\n'),nomeSalvo=atual?.nome
 useEffect(()=>{if(linhasSalvas!==undefined)setTexto(linhasSalvas);if(nomeSalvo!==undefined)setNome(nomeSalvo)},[id,linhasSalvas,nomeSalvo])
 function escolher(valor:string){const f=colecoes.find(c=>c.id===valor);setId(valor);setNome(f?.nome??'');setTexto(f?.itens.join('\n')??'');setAviso('')}
 function salvar(){
  if(!nome.trim())return
  if(!atual&&colecoes.length>=30){setAviso('Limite de 30 coleções por site.');return}
  if(texto.split(/\r?\n/).filter(s=>s.trim()).length>100||texto.split(/\r?\n/).some(s=>s.length>500)){setAviso('Use até 100 linhas de 500 caracteres.');return}
  const f={id:atual?.id??idNovo('colecao'),nome:nome.trim().slice(0,100),itens:linhasDaColecao(texto)}
  edicao.atualizarSite(s=>({...s,colecoes:atual?(s.colecoes??[]).map(x=>x.id===f.id?f:x):[...(s.colecoes??[]),f]}))
  setId(f.id);setAviso('Coleção salva no rascunho do site.')
 }
 function inserir(tipo:'grade'|'lista'|'catalogo'|'tabela'){
  if(!atual||!edicao.pagina)return
  const c={...criarComponente(tipo),titulo:atual.nome,itens:atual.itens,exemplo:false}
  const r=inserirReceitasEmLote(edicao.pagina,edicao.secao?.id,[{item:{tipo:'elemento',receita:c},quantidade:1}])
  if('erro' in r){setAviso(r.erro);return}
  edicao.atualizarPagina(()=>({...r.pagina,secoes:r.pagina.secoes.map(s=>({...s,componentes:s.componentes.map(x=>x.id===r.componenteId?{...x,colecaoId:atual.id}:x)}))}))
  edicao.selecionar(r.secaoId,r.componenteId)
 }
 return <section className="bv" aria-label="Coleções dinâmicas"><button type="button" className="bv-abrir" aria-expanded={aberta} onClick={()=>setAberta(v=>!v)}>Coleções dinâmicas <small>{colecoes.length}</small></button>
 {aberta&&<>
 <small>Uma fonte de dados para várias listas, grades, tabelas e catálogos deste site.</small>
 <select aria-label="Selecionar coleção" value={id} onChange={e=>escolher(e.target.value)}><option value="">Nova coleção</option>{colecoes.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}</select>
 <label>Nome da coleção<input aria-label="Nome da coleção" maxLength={100} value={nome} onChange={e=>setNome(e.target.value)}/></label>
 <label>Registros (um por linha; separe colunas por |)<textarea aria-label="Registros da coleção" rows={5} value={texto} maxLength={50100} onChange={e=>setTexto(e.target.value)} placeholder={'Produto | R$ 10,00 | Descrição'}/></label>
 <button type="button" disabled={!nome.trim()} onClick={salvar}>Salvar coleção</button>
 {atual&&<><div className="bv-filtros">{(['grade','lista','catalogo','tabela'] as const).map(t=><button key={t} type="button" onClick={()=>inserir(t)}>Inserir {t==='catalogo'?'catálogo':t}</button>)}</div>
 {comp&&TIPOS_COM_COLECAO.has(comp.tipo)&&<button type="button" onClick={()=>edicao.atualizarComponente(comp.id,c=>({...c,colecaoId:atual.id,itens:atual.itens,exemplo:false}))}>Vincular ao elemento selecionado</button>}
 <button type="button" onClick={()=>{if(window.confirm('Excluir coleção? Os elementos manterão a última versão dos dados.')){edicao.atualizarSite(s=>({...s,colecoes:(s.colecoes??[]).filter(f=>f.id!==id)}));escolher('')}}}>Excluir coleção</button></>}
 {comp?.colecaoId&&<button type="button" onClick={()=>edicao.atualizarComponente(comp.id,c=>{const novo={...c};delete novo.colecaoId;return novo})}>Desvincular elemento selecionado</button>}
 {aviso&&<small role="status">{aviso}</small>}
 </>}
 </section>
}
