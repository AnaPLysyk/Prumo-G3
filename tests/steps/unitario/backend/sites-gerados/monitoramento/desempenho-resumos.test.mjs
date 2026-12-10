import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resumirSite,alteracoesNoResumo,nomeDoSite,textoEstavel} from '../../../../../../backend/sites-gerados/publicacao/resumo-de-site.ts'
import {ServicoAssinaturas} from '../../../../../../backend/plataforma/assinaturas/servico-assinaturas.ts'
import {PortfolioUsuarioService} from '../../../../../../backend/sites-gerados/publicacao/servico-usuario.ts'

test('resumo conserva nome e estado de publicacao, inclusive documentos legados',()=>{
 const base={id:'site',endereco:'site-qa',publicado:true,emExemplos:false,atualizadoEm:'2026-12-05T12:00:00Z'}
 const estado={ana_portfolio_editor_v106:JSON.stringify({identity:{name:'Nome legado'},fields:[]})}
 const conteudo={website:{nome:' Site QA '},profile:{name:'Perfil'},prototypeState:estado}
 assert.equal(resumirSite({...base,conteudo,conteudoPublicado:structuredClone(conteudo)}).alteracoesNaoPublicadas,false)
 assert.equal(resumirSite({...base,conteudo,conteudoPublicado:{...conteudo,website:{nome:'Outro'}}}).alteracoesNaoPublicadas,true)
 assert.equal(resumirSite({...base,conteudo}).alteracoesNaoPublicadas,true)
 assert.equal(nomeDoSite(' ',estado.ana_portfolio_editor_v106,'Perfil'),'Nome legado')
 assert.equal(nomeDoSite(null,'invalido','Perfil'),'Perfil')
 assert.equal(alteracoesNoResumo(true,estado,estado,true),false)
 assert.equal(alteracoesNoResumo(false,estado,estado,true),true)
 assert.equal(alteracoesNoResumo(true,undefined,undefined,false),true)
 const sujo={ana_portfolio_custom_builder_v156:'<script>malicioso</script><p>Texto</p>'}
 assert.equal(alteracoesNoResumo(true,sujo,sujo,true),true)
 assert.equal(alteracoesNoResumo(true,sujo,{ana_portfolio_custom_builder_v156:'<p>Texto</p>'},true),false)
 assert.equal(textoEstavel({b:1,a:2}),textoEstavel({a:2,b:1}))
})
test('consulta em lote preserva precedencia e le dados da conta apenas uma vez',async()=>{
 let status='ativo',contaSuspensa=false,trialAtivo=true,papel='comum'
 const chamadas={}
 const contar=(k,valor)=>async()=>{chamadas[k]=(chamadas[k]??0)+1;return valor()}
 const repo={
  buscarUsuarioPorId:contar('usuario',()=>({status,papel})),
  buscarSuspensaoAdministrativa:contar('conta',()=>contaSuspensa?{justificativa:'Conta suspensa'}:undefined),
  buscarAssinatura:contar('assinatura',()=>undefined),
  listarCortesias:contar('cortesias',()=>[]),
  buscarPeriodoGratuito:contar('trial',()=>trialAtivo?{venceEm:'2027-01-01'}:undefined),
  buscarSuspensaoDeSite:async id=>{chamadas.site=(chamadas.site??0)+1;return id==='b'?{motivo:'Site suspenso'}:undefined}
 }
 const servico=new ServicoAssinaturas(repo,{relogio:()=>new Date('2026-12-05')})
 const ids=['a','b','c','d','e']
 let m=await servico.motivosDaSuspensaoDosSites('dono',ids)
 assert.equal(m.get('a'),undefined);assert.equal(m.get('b'),'Site suspenso')
 assert.deepEqual(chamadas,{usuario:1,conta:1,assinatura:1,cortesias:1,trial:1,site:5})
 contaSuspensa=true;m=await servico.motivosDaSuspensaoDosSites('dono',ids)
 assert.equal(m.get('a'),'Conta suspensa');assert.equal(m.get('b'),'Site suspenso')
 status='bloqueado';m=await servico.motivosDaSuspensaoDosSites('dono',ids)
 assert.match(m.get('b'),/^Conta bloqueada/)
 status='ativo';contaSuspensa=false;trialAtivo=false
 assert.match(await servico.motivoDaSuspensao('dono','a'),/assinatura vencidos/)
 papel='administradora';assert.equal(await servico.motivoDaSuspensao('dono','a'),undefined)
})
test('listagem usa resumo, nao le documentos completos e nao entrega id interno',async()=>{
 const resumo={id:'site-interno',endereco:'site-qa',nome:'Site QA',publicado:true,emExemplos:false,atualizadoEm:'2026-12-05T12:00:00Z',alteracoesNaoPublicadas:false}
 const repo={listarResumosDoUsuario:async id=>{assert.equal(id,'dono');return [resumo]},listarPortfoliosDoUsuario:async()=>{throw Error('consulta pesada proibida')}}
 const assinaturas={motivosDaSuspensaoDosSites:async(id,ids)=>{assert.equal(id,'dono');assert.deepEqual(ids,['site-interno']);return new Map([['site-interno','justificativa privada']])}}
 const s=new PortfolioUsuarioService(repo,assinaturas)
 const lista=await s.listarDaConta('dono')
 assert.equal(lista[0].id,undefined);assert.equal(lista[0].suspenso,true);assert.match(lista[0].motivoDaSuspensao,/Suspenso pela administra/)
})
