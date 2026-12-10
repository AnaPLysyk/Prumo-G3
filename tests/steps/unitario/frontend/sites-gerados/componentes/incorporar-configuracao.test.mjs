import assert from 'node:assert/strict'
import test from 'node:test'
import { destinoDoPrototipo, ITENS_PADRAO_DO_PROTOTIPO, montarConfiguracaoDoPrototipo } from '../../../../../../frontend/sites-gerados/componentes/incorporar/configuracao-do-prototipo.ts'

test('os itens de Conteúdo viram os ajustes do site, dos módulos e das regras do protótipo', () => {
  const m = montarConfiguracaoDoPrototipo([
    'nome | Gunzel Barber', 'telefone | (51) 99204-4739', 'comodidades | Wi-fi, Estacionamento', 'pagamento | Pix; Dinheiro',
    'modulo.fidelidade | não', 'modulo.agenda | sim', 'modulo.inexistente | sim',
    'regra.prazo-profissional | 7', 'regra.limite-global | abc', 'regra.fidelidade-a-cada | 6', 'regra.fidelidade-premio | Corte grátis',
    'linha sem separador',
  ], { destaque: '#c9a46a' })
  assert.equal(m.tipo, 'prumo-configuracao')
  assert.deepEqual(m.site, { name: 'Gunzel Barber', phone: '(51) 99204-4739', amen: ['Wi-fi', 'Estacionamento'], pay: ['Pix', 'Dinheiro'] })
  assert.deepEqual(m.modulos, { fidelidade: false, agenda: true }, 'módulo que não existe no protótipo é ignorado')
  assert.deepEqual(m.regras, { offerMin: 7 }, 'valor que não é número é ignorado')
  assert.deepEqual(m.fidelidade, { every: 6, reward: 'Corte grátis' })
  assert.equal(m.tema.destaque, '#c9a46a')
})

test('os ajustes iniciais trazem os dados reais da Gunzel e os oito módulos ligados', () => {
  const m = montarConfiguracaoDoPrototipo(ITENS_PADRAO_DO_PROTOTIPO)
  assert.equal(m.site.addr1, 'Rua Lopez Trovão, 302')
  assert.equal(m.site.cep, '93320-500')
  assert.equal(Object.keys(m.modulos).length, 8)
  assert.ok(Object.values(m.modulos).every(Boolean))
  assert.deepEqual(m.regras, { offerMin: 5, clientMin: 5, globalMin: 30 })
})

test('só aceita páginas do próprio serviço em /prototipos/', () => {
  assert.equal(destinoDoPrototipo('/prototipos/gunzel-barber.html'), '/prototipos/gunzel-barber.html')
  assert.equal(destinoDoPrototipo('/prototipos/gunzel-barber.html?vista=site'), '/prototipos/gunzel-barber.html?vista=site')
  for (const ruim of ['https://exemplo.com/a.html', '//exemplo.com/a.html', '/prototipos/../admin.html', '/prototipos/a.html?x=1', 'javascript:alert(1)', '', undefined]) assert.equal(destinoDoPrototipo(ruim), '')
})
