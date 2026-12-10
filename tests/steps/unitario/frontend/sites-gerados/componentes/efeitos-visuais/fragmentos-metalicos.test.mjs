import assert from 'node:assert/strict'
import test from 'node:test'
import { FRAGMENTOS_PADRAO, criarMedidorDeQuadros, normalizarFragmentos } from '../../../../../../../frontend/compartilhado/recursos-3d/fragmentos-metalicos.ts'

test('dado um site sem configuração, os fragmentos ficam desligados', () => {
  assert.equal(normalizarFragmentos(undefined).ativo, false)
  assert.equal(normalizarFragmentos(null).comportamento, 'repulsao')
})

test('dado valores fora do limite, a configuração é corrigida', () => {
  const c = normalizarFragmentos({ ativo: true, quantidade: 9999, raio: 1, forca: -5, cor: 'url(x)', comportamento: 'explodir' })
  assert.equal(c.ativo, true)
  assert.equal(c.quantidade, 200)
  assert.equal(c.raio, 40)
  assert.equal(c.forca, 0)
  assert.equal(c.cor, FRAGMENTOS_PADRAO.cor)
  assert.equal(c.comportamento, 'repulsao')
})

test('o tamanho máximo nunca fica menor que o mínimo', () => {
  const c = normalizarFragmentos({ tamanhoMinimo: 30, tamanhoMaximo: 6 })
  assert.ok(c.tamanhoMaximo > c.tamanhoMinimo)
})

test('proteger conteúdo vem ligado por padrão', () => {
  assert.equal(normalizarFragmentos({}).protegerConteudo, true)
  assert.equal(normalizarFragmentos({ protegerConteudo: false }).protegerConteudo, false)
})

test('dado um aparelho que acompanha (16 ms por quadro), a animação nunca é reduzida', () => {
  const medidor = criarMedidorDeQuadros()
  for (let i = 0; i < 300; i++) medidor.registrar(16)
  assert.equal(medidor.nivel, 0)
})

test('dado um quadro lento isolado, a animação não é reduzida', () => {
  const medidor = criarMedidorDeQuadros()
  for (let i = 0; i < 50; i++) medidor.registrar(16)
  medidor.registrar(200)
  for (let i = 0; i < 50; i++) medidor.registrar(16)
  assert.equal(medidor.nivel, 0)
})

test('dado um aparelho que só entrega 3 quadros por segundo, a animação sobe de nível até parar', () => {
  const medidor = criarMedidorDeQuadros()
  const niveis = new Set()
  for (let i = 0; i < 200; i++) {
    if (medidor.registrar(300)) niveis.add(medidor.nivel)
  }
  assert.deepEqual([...niveis], [1, 2, 3])
  assert.equal(medidor.nivel, 3)
})

test('dado um aparelho médio (60 ms por quadro), a animação reduz mas continua rodando', () => {
  const medidor = criarMedidorDeQuadros()
  for (let i = 0; i < 300; i++) medidor.registrar(60)
  assert.equal(medidor.nivel, 1)
})

test('formas e distribuição opcionais preservam o formato original e rejeitam valores desconhecidos',()=>{
 assert.equal(normalizarFragmentos({}).forma,'metal')
 assert.equal(normalizarFragmentos({forma:'pizza',distribuicao:'bordas'}).forma,'pizza')
 assert.equal(normalizarFragmentos({forma:'hamburguer',distribuicao:'centro'}).distribuicao,'centro')
 assert.equal(normalizarFragmentos({forma:'invalida',distribuicao:'invalida'}).forma,'metal')
 assert.equal(normalizarFragmentos({distribuicao:'invalida'}).distribuicao,'livre')
})

// ---------- Partícula importada (forma 'imagem') ----------
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

test('a partícula só viaja como data: de imagem, nunca endereço externo', () => {
  assert.equal(normalizarFragmentos({ forma: 'imagem', imagem: PNG }).imagem, PNG)
  assert.equal(normalizarFragmentos({ forma: 'imagem', imagem: 'https://exemplo.com/sol.png' }).imagem, undefined)
  assert.equal(normalizarFragmentos({ forma: 'imagem', imagem: 'data:application/javascript,alert(1)' }).imagem, undefined)
  assert.equal(normalizarFragmentos({ forma: 'imagem', imagem: 'javascript:alert(1)' }).imagem, undefined)
})

test('a partícula grande demais é descartada em vez de estourar o documento', () => {
  assert.equal(normalizarFragmentos({ forma: 'imagem', imagem: PNG + 'A'.repeat(700_000) }).imagem, undefined)
})

test('a escolha "imagem" continua escolhida mesmo antes de importar o arquivo', () => {
  assert.equal(normalizarFragmentos({ forma: 'imagem' }).forma, 'imagem')
  assert.equal(normalizarFragmentos({ forma: 'imagem', imagem: 42 }).forma, 'imagem')
})

test('a rotação tem padrão e não passa do intervalo', () => {
  assert.equal(normalizarFragmentos({}).rotacao, FRAGMENTOS_PADRAO.rotacao)
  assert.equal(normalizarFragmentos({ rotacao: 900 }).rotacao, 100)
  assert.equal(normalizarFragmentos({ rotacao: -20 }).rotacao, 0)
  assert.equal(normalizarFragmentos({ rotacao: 'muito' }).rotacao, FRAGMENTOS_PADRAO.rotacao)
})

test('catálogo ampliado aceita todas as formas e limita misturas válidas',async()=>{
 const {FORMAS_DE_PARTICULA}=await import('../../../../../../../frontend/compartilhado/recursos-3d/catalogo-de-particulas.ts')
 assert.equal(FORMAS_DE_PARTICULA.length,46)
 for(const f of FORMAS_DE_PARTICULA)assert.equal(normalizarFragmentos({forma:f.valor}).forma,f.valor)
 assert.deepEqual(normalizarFragmentos({formas:['pizza','pizza','folha','inexistente','imagem'],recorteImagem:true}).formas,['pizza','folha','imagem'])
 assert.equal(normalizarFragmentos({formas:FORMAS_DE_PARTICULA.map(f=>f.valor)}).formas.length,12)
 assert.equal(normalizarFragmentos({recorteImagem:true}).recorteImagem,true)
})

test('novas reações do cursor são preservadas na normalização',()=>{
 for(const comportamento of ['repulsao','atracao','esticar','orbitar','nenhum'])assert.equal(normalizarFragmentos({comportamento}).comportamento,comportamento)
})
