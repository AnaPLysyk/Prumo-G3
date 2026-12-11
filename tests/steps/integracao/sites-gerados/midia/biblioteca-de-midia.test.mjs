import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { semearClienteEmDemonstracao } = await import('../../../../../backend/sites-gerados/modelos-e-exemplos/semear-cliente-demonstracao.ts')
const { identificarMidia } = await import('../../../../../backend/sites-gerados/midia/identificar-midia.ts')

// Arquivos de verdade, minúsculos (gerados com ffmpeg): o servidor lê o conteúdo, não o tipo declarado.
const arquivo = (base64) => Buffer.from(base64, 'base64')
const JPG = arquivo('/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABNAAEBAAAAAAAAAAAAAAAAAAAABwEBAQEAAAAAAAAAAAAAAAAAAAUGEAEAAAAAAAAAAAAAAAAAAAAAEQEAAAAAAAAAAAAAAAAAAAAA/8AAEQgAIAAwAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8ApIDOK4AAAAAAAAAD/9k=')
const PNG = arquivo('iVBORw0KGgoAAAANSUhEUgAAABgAAAAoCAIAAABrb60CAAAACXBIWXMAAAABAAAAAQBPJcTWAAAAGklEQVR4nO3BMQEAAADCoPVPbQlPoAAAgLcBC2gAAbEly1cAAAAASUVORK5CYII=')
const WEBP = arquivo('UklGRkwAAABXRUJQVlA4IEAAAAAwAwCdASooABgAPpFGnkslo6KhpWgAsBIJZwDQGA8xNu8AAP71WL//3OB//s4H/+zgfx1/zbkWmWXGJFbX4AAA')
const MP4 = arquivo('AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAOwbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAtp0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAEAAAABwAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAIAAABAAAAAAJSbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAKABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAAB/W1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAb1zdGJsAAAAvXN0c2QAAAAAAAAAAQAAAK1hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAEAAcABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAM2F2Y0MBZAAK/+EAGGdkAAqs2UQ+wEQAAAMABAAAAwBQPEiWWAEABGjvvLD9+PgAAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAAG1AAABtQAAAAGHN0dHMAAAAAAAAAAQAAAAoAAAQAAAAAFHN0c3MAAAAAAAAAAQAAAAEAAABgY3R0cwAAAAAAAAAKAAAAAQAACAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAACAAAAAAcc3RzYwAAAAAAAAABAAAAAQAAAAoAAAABAAAAPHN0c3oAAAAAAAAAAAAAAAoAAALxAAAADwAAAAwAAAAMAAAADAAAABAAAAAOAAAADAAAAAwAAAAQAAAAFHN0Y28AAAAAAAAAAQAAA+AAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAADcm1kYXQAAAK4BgX//7TcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MSByZWY9MSBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MyBtZT1oZXggc3VibWU9MiBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0wIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MCA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0wIHRocmVhZHM9MyBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgc3RpdGNoYWJsZT0xIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0zIGJfcHlyYW1pZD0yIGJfYWRhcHQ9MSBiX2JpYXM9MCBkaXJlY3Q9MSB3ZWlnaHRiPTEgb3Blbl9nb3A9MCB3ZWlnaHRwPTEga2V5aW50PTI1MCBrZXlpbnRfbWluPTEwIHNjZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9MTAgcmM9Y3JmIG1idHJlZT0xIGNyZj0yMy4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQwIGFxPTE6MS4wMACAAAAAMWWIhAAU/+J/Bd76Rc4kgH9t174HfPC3e8aeaS1BdYN2MXetyWHVnRJIxn0Xy1ATySkAAAALQZokGIJ//qpVCggAAAAIQZ5CQgj/AYkAAAAIAZ5hRBD/Ah4AAAAIAZ5jRBD/Ah8AAAAMQZpoNExBH/6plh7xAAAACkGehkURLBH/AYkAAAAIAZ6lRBD/Ah8AAAAIAZ6nRBD/Ah4AAAAMQZqpNExBD/6nhDyg')
const WEBM = arquivo('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJpEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggJT7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiEB/QAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYgRtjY1eLoNsJyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAX14QDgibCBQLqBcJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYgRtjY1eLoNsGfIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDAuNTAwMDAwMDAwAB9DtnVArueBAKPJgQAAgHAEAJ0BKkAAcAAARwiFhYiFhIgCAgJ1qgP4A/oCBuvHzp06dOnTp06dOnTfAP79bvP/45k3MMT/jm3/8WE8DijI//FRAKOWgQBkANEBAAUQrAAYABhYL/QACJAYAKOWgQDIANEBAAUQrAAYABhYL/QACJAYAKOWgQEsANEBAAUQrAAYABhYL/QACJAYAKOWgQGQANEBAAUQrAAYABhYL/QACJAYABxTu2uRu4+zgQC3iveBAfGCAZ/wgQM=')

const SENHA = 'senha-de-teste-123'
const repositorio = new RepositorioPlataformaEmMemoria()
const auth = (token) => ({ authorization: `Bearer ${token}` })
let app
let dona
let outra

const entrar = async (email) => {
  await semearClienteEmDemonstracao(repositorio, { email, nome: 'Conta de Teste', senha: SENHA, modelo: 'barbearia' })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email, password: SENHA } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  return resposta.json().accessToken
}
const enviar = (token, corpo, tipo = 'application/octet-stream', consulta = '') => app.inject({ method: 'POST', url: `/api/v1/me/midias${consulta}`, headers: { ...auth(token), 'content-type': tipo }, payload: corpo })

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) }, gerarCodigo: () => '123456' },
  })
  await app.ready()
  dona = await entrar('dona-da-midia@teste.local')
  outra = await entrar('outra-conta@teste.local')
})

after(async () => { await app.close() })

test('substituir o conteúdo de um arquivo do modelo atualiza a posição sem conservar a versão antiga', async () => {
  const base = {
    modelo: 'modelo-de-teste', ordem: 0, arquivo: 'reels-001.mp4', grupo: 'reels', nome: 'Reel',
    descricao: '', fonte: 'https://www.instagram.com/reel/teste/', formato: 'video/mp4', categoria: 'video',
    largura: 720, altura: 1280, duracaoMs: 1000,
  }
  await repositorio.salvarMidiaDeModelo({ ...base, bytes: 3, sha256: 'a'.repeat(64), conteudo: Buffer.from('old') })
  await repositorio.salvarMidiaDeModelo({ ...base, bytes: 4, sha256: 'b'.repeat(64), conteudo: Buffer.from('novo') })

  const colecao = await repositorio.listarMidiasDeModelo(base.modelo)
  assert.equal(colecao.length, 1)
  assert.equal(colecao[0].sha256, 'b'.repeat(64))
  assert.deepEqual(colecao[0].conteudo, Buffer.from('novo'))
})

test('foto enviada fica no banco e qualquer visitante a vê pelo endereço público', async () => {
  const envio = await enviar(dona, JPG, 'image/jpeg', '?nome=Corte%20degrad%C3%AA')
  assert.equal(envio.statusCode, 201, envio.body)
  const { midia, repetida } = envio.json()
  assert.equal(repetida, false)
  assert.equal(midia.categoria, 'foto')
  assert.equal(midia.formato, 'image/jpeg')
  assert.equal(midia.nome, 'Corte degradê')
  assert.deepEqual([midia.largura, midia.altura], [48, 32])
  assert.equal(midia.bytes, JPG.length)
  assert.equal(midia.url, `/api/v1/midias/${midia.id}`)
  assert.equal('sha256' in midia || 'usuarioId' in midia, false, 'a resposta não expõe o resumo do arquivo nem o dono')

  const publica = await app.inject({ method: 'GET', url: midia.url })
  assert.equal(publica.statusCode, 200)
  assert.equal(publica.headers['content-type'], 'image/jpeg')
  assert.equal(publica.headers['x-content-type-options'], 'nosniff')
  assert.deepEqual(publica.rawPayload, JPG)

  const condicional = await app.inject({ method: 'GET', url: midia.url, headers: { 'if-none-match': publica.headers.etag } })
  assert.equal(condicional.statusCode, 304)
})

test('o mesmo arquivo na mesma conta não é guardado duas vezes', async () => {
  const primeira = (await enviar(dona, PNG, 'image/png')).json()
  const segunda = await enviar(dona, PNG, 'image/png')
  assert.equal(segunda.statusCode, 200)
  assert.equal(segunda.json().repetida, true)
  assert.equal(segunda.json().midia.id, primeira.midia.id)
  const lista = (await app.inject({ method: 'GET', url: '/api/v1/me/midias', headers: auth(dona) })).json()
  assert.equal(lista.itens.filter((item) => item.id === primeira.midia.id).length, 1)
  assert.ok(lista.usadoBytes >= PNG.length + JPG.length && lista.limiteBytes > lista.usadoBytes)
})

test('arquivo que não é foto nem vídeo é recusado mesmo declarado como imagem', async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'.padEnd(64, ' '))
  for (const corpo of [svg, Buffer.from('#!/bin/sh\necho nao sou imagem\n'.padEnd(64, ' ')), Buffer.alloc(4)]) {
    const resposta = await enviar(dona, corpo, 'image/png')
    assert.equal(resposta.statusCode, 400, resposta.body)
    assert.equal(resposta.json().code, 'MIDIA_INVALIDA')
  }
})

test('foto acima de 15 MB é recusada com 413', async () => {
  const grande = Buffer.concat([JPG, Buffer.alloc(15 * 1024 * 1024)])
  const resposta = await enviar(dona, grande, 'image/jpeg')
  assert.equal(resposta.statusCode, 413, resposta.body)
  assert.equal(resposta.json().code, 'MIDIA_GRANDE_DEMAIS')
})

test('vídeo MP4 traz duração e tamanho do quadro e toca em partes (Range), como o iPhone exige', async () => {
  const envio = await enviar(dona, MP4, 'video/mp4', '?nome=Reel%201')
  assert.equal(envio.statusCode, 201, envio.body)
  const { midia } = envio.json()
  assert.equal(midia.categoria, 'video')
  assert.deepEqual([midia.largura, midia.altura], [64, 112])
  assert.ok(Math.abs(midia.duracaoMs - 1000) <= 100, `duração ${midia.duracaoMs}`)

  const inicio = await app.inject({ method: 'GET', url: midia.url, headers: { range: 'bytes=0-99' } })
  assert.equal(inicio.statusCode, 206)
  assert.equal(inicio.headers['content-range'], `bytes 0-99/${MP4.length}`)
  assert.equal(inicio.headers['accept-ranges'], 'bytes')
  assert.deepEqual(inicio.rawPayload, MP4.subarray(0, 100))
  const fim = await app.inject({ method: 'GET', url: midia.url, headers: { range: 'bytes=-50' } })
  assert.equal(fim.statusCode, 206)
  assert.deepEqual(fim.rawPayload, MP4.subarray(MP4.length - 50))
  const aberto = await app.inject({ method: 'GET', url: midia.url, headers: { range: `bytes=${MP4.length - 10}-` } })
  assert.equal(aberto.statusCode, 206)
  assert.equal(aberto.rawPayload.length, 10)
  const alem = await app.inject({ method: 'GET', url: midia.url, headers: { range: `bytes=${MP4.length + 5}-` } })
  assert.equal(alem.statusCode, 416)
  assert.equal(alem.headers['content-range'], `bytes */${MP4.length}`)
  const lixo = await app.inject({ method: 'GET', url: midia.url, headers: { range: 'bytes=abc' } })
  assert.equal(lixo.statusCode, 416)
})

test('reconhece WebP, WebM e as medidas de cada formato pelo conteúdo', () => {
  assert.deepEqual(identificarMidia(WEBP)?.formato, 'image/webp')
  assert.deepEqual([identificarMidia(WEBP)?.largura, identificarMidia(WEBP)?.altura], [40, 24])
  assert.deepEqual([identificarMidia(PNG)?.largura, identificarMidia(PNG)?.altura], [24, 40])
  assert.equal(identificarMidia(WEBM)?.formato, 'video/webm')
  assert.equal(identificarMidia(WEBM)?.categoria, 'video')
  assert.equal(identificarMidia(Buffer.from('GIF89a\x05\x00\x03\x00'.padEnd(20, '\x00'), 'latin1'))?.formato, 'image/gif')
  assert.equal(identificarMidia(Buffer.from('texto qualquer que não é mídia')), undefined)
})

test('trocar o arquivo mantém o endereço, e só dentro da mesma categoria', async () => {
  const original = (await enviar(dona, WEBP, 'image/webp', '?nome=Capa')).json().midia
  const troca = await app.inject({ method: 'PUT', url: `/api/v1/me/midias/${original.id}/arquivo`, headers: { ...auth(dona), 'content-type': 'image/png' }, payload: PNG })
  assert.equal(troca.statusCode, 200, troca.body)
  assert.equal(troca.json().id, original.id)
  assert.equal(troca.json().formato, 'image/png')
  assert.equal(troca.json().nome, 'Capa', 'a troca não perde o nome')
  const publica = await app.inject({ method: 'GET', url: original.url })
  assert.deepEqual(publica.rawPayload, PNG)
  assert.equal(publica.headers['content-type'], 'image/png')

  const comoVideo = await app.inject({ method: 'PUT', url: `/api/v1/me/midias/${original.id}/arquivo`, headers: { ...auth(dona), 'content-type': 'video/mp4' }, payload: MP4 })
  assert.equal(comoVideo.statusCode, 400)
  assert.equal(comoVideo.json().code, 'MIDIA_CATEGORIA_DIFERENTE')
})

test('cada conta só enxerga e mexe nas próprias mídias', async () => {
  const minha = (await enviar(dona, WEBM, 'video/webm', '?largura=64&altura=112&duracaoMs=500')).json().midia
  assert.deepEqual([minha.largura, minha.altura, minha.duracaoMs], [64, 112, 500], 'WebM usa as medidas informadas pelo navegador')
  const listaDaOutra = (await app.inject({ method: 'GET', url: '/api/v1/me/midias', headers: auth(outra) })).json()
  assert.equal(listaDaOutra.itens.some((item) => item.id === minha.id), false)
  const renomear = await app.inject({ method: 'PATCH', url: `/api/v1/me/midias/${minha.id}`, headers: auth(outra), payload: { nome: 'invasão' } })
  assert.equal(renomear.statusCode, 404)
  const trocar = await app.inject({ method: 'PUT', url: `/api/v1/me/midias/${minha.id}/arquivo`, headers: { ...auth(outra), 'content-type': 'video/webm' }, payload: WEBM })
  assert.equal(trocar.statusCode, 404)
  const apagar = await app.inject({ method: 'DELETE', url: `/api/v1/me/midias/${minha.id}`, headers: auth(outra) })
  assert.equal(apagar.statusCode, 404)
  assert.equal((await app.inject({ method: 'GET', url: minha.url })).statusCode, 200, 'a mídia da dona continua no ar')
})

test('sem login não envia, não lista, não troca nem exclui', async () => {
  const id = '00000000-0000-4000-8000-000000000001'
  assert.equal((await app.inject({ method: 'POST', url: '/api/v1/me/midias', headers: { 'content-type': 'image/jpeg' }, payload: JPG })).statusCode, 401)
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/me/midias' })).statusCode, 401)
  assert.equal((await app.inject({ method: 'PUT', url: `/api/v1/me/midias/${id}/arquivo`, headers: { 'content-type': 'image/jpeg' }, payload: JPG })).statusCode, 401)
  assert.equal((await app.inject({ method: 'DELETE', url: `/api/v1/me/midias/${id}` })).statusCode, 401)
  assert.equal((await app.inject({ method: 'GET', url: `/api/v1/midias/${id}` })).statusCode, 404)
})

test('renomear limpa o texto, descrição serve de texto alternativo, e excluir tira do ar', async () => {
  const midia = (await enviar(dona, JPG, 'image/jpeg', '?nome=Outra')).json().midia
  const edicao = await app.inject({ method: 'PATCH', url: `/api/v1/me/midias/${midia.id}`, headers: auth(dona), payload: { nome: '  Fachada <b>nova</b>  ', descricao: 'Fachada da Gunzel Barber' } })
  assert.equal(edicao.statusCode, 200, edicao.body)
  assert.equal(edicao.json().nome, 'Fachada b nova /b')
  assert.equal(edicao.json().descricao, 'Fachada da Gunzel Barber')
  const vazio = await app.inject({ method: 'PATCH', url: `/api/v1/me/midias/${midia.id}`, headers: auth(dona), payload: { nome: '   ' } })
  assert.equal(vazio.statusCode, 400)
  const exclusao = await app.inject({ method: 'DELETE', url: `/api/v1/me/midias/${midia.id}`, headers: auth(dona) })
  assert.equal(exclusao.statusCode, 204)
  assert.equal((await app.inject({ method: 'GET', url: midia.url })).statusCode, 404)
  assert.equal((await app.inject({ method: 'DELETE', url: `/api/v1/me/midias/${midia.id}`, headers: auth(dona) })).statusCode, 404)
})
