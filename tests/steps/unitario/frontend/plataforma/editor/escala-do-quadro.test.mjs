import {test} from 'node:test'
import assert from 'node:assert/strict'
import {escalaDoQuadro,caixaDoQuadro} from '../../../../../../frontend/plataforma/editor/ferramentas/escala-do-quadro.ts'
import {PERFIS} from '../../../../../../frontend/plataforma/editor/paineis/EmuladorDeDispositivos.tsx'

// A régua da rodada: o quadro tem que encostar na borda inferior da área de trabalho.
test('aparelho curto preenche a altura da área em vez de deixar faixa vazia embaixo',()=>{
  const e=escalaDoQuadro(1000,900,390,844)
  assert.ok(e>1,'um iPhone 13 em área de 900 px de altura precisa escalar acima de 1 (era o teto antigo)')
  const caixa=caixaDoQuadro(e,390,844)
  assert.ok(900-caixa.height<=1,'sobra vertical maior que 1 px: '+caixa.height)
  assert.ok(caixa.width<=1000,'o quadro não pode estourar a largura da área')
})

test('aparelho maior que a área continua reduzindo e nunca estoura nenhum eixo',()=>{
  for(const categoria of ['computador','tablet','celular'])for(const perfil of PERFIS[categoria]){
    for(const area of [[1000,900],[520,700],[1600,300]]){
      const e=escalaDoQuadro(area[0],area[1],perfil.largura,perfil.altura)
      const caixa=caixaDoQuadro(e,perfil.largura,perfil.altura)
      assert.ok(caixa.width<=area[0]+1&&caixa.height<=area[1]+1,`${perfil.id} em ${area}: ${caixa.width}×${caixa.height}`)
      assert.ok(e>=0.05&&e<=Math.max(area[0]/perfil.largura,area[1]/perfil.altura)+1e-9,'fora do intervalo de cabimento')
    }
  }
})

test('um dos dois eixos fica preenchido por inteiro',()=>{
  for(const perfil of [...PERFIS.celular,...PERFIS.tablet,...PERFIS.computador]){
    const area=[1000,900],e=escalaDoQuadro(area[0],area[1],perfil.largura,perfil.altura)
    const caixa=caixaDoQuadro(e,perfil.largura,perfil.altura)
    const folga=Math.min(area[0]-caixa.width,area[1]-caixa.height)
    assert.ok(folga<=Math.max(2,e),'o quadro precisa encostar em pelo menos uma borda: folga '+folga)
  }
})

test('sem área medida o quadro mantém o tamanho real do aparelho',()=>{
  assert.equal(escalaDoQuadro(0,900,390,844),1)
  assert.equal(escalaDoQuadro(1000,0,390,844),1)
  assert.equal(escalaDoQuadro(1000,900,0,844),1)
})
