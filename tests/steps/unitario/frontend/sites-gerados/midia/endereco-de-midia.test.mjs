import assert from 'node:assert/strict'
import test from 'node:test'
import { comOrigemDaApi, ehMidiaDaBiblioteca, ehVideo, idDaMidia, referenciaDaMidia } from '../../../../../../frontend/sites-gerados/midia/endereco-de-midia.ts'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

test('a referência de foto e de vídeo da biblioteca é curta, sem origem, e volta ao mesmo id', () => {
  const foto = referenciaDaMidia({ id: ID, categoria: 'foto' })
  const video = referenciaDaMidia({ id: ID, categoria: 'video' })
  assert.equal(foto, `/api/v1/midias/${ID}`)
  assert.equal(video, `/api/v1/midias/${ID}?c=video`)
  assert.equal(ehMidiaDaBiblioteca(foto), true)
  assert.equal(ehMidiaDaBiblioteca(video), true)
  assert.equal(idDaMidia(video), ID)
  assert.equal(ehVideo(video), true)
  assert.equal(ehVideo(foto), false)
})

test('só endereços da biblioteca ganham a origem da API; o resto fica como está', () => {
  assert.equal(comOrigemDaApi(`/api/v1/midias/${ID}`, 'http://127.0.0.1:3333'), `http://127.0.0.1:3333/api/v1/midias/${ID}`)
  assert.equal(comOrigemDaApi(`/api/v1/midias/${ID}`, ''), `/api/v1/midias/${ID}`)
  for (const fora of ['https://exemplo.com/a.jpg', 'data:image/png;base64,AAAA', '/api/v1/midias/nao-e-id', `/api/v1/midias/${ID}x`, `//evil.com/api/v1/midias/${ID}`]) {
    assert.equal(comOrigemDaApi(fora, 'http://x'), fora, fora)
    assert.equal(ehMidiaDaBiblioteca(fora), false, fora)
  }
})

test('reconhece vídeo por marca da biblioteca, extensão ou data URI', () => {
  assert.equal(ehVideo('https://exemplo.com/reel.mp4'), true)
  assert.equal(ehVideo('/videos/corte.webm?x=1'), true)
  assert.equal(ehVideo('data:video/mp4;base64,AAAA'), true)
  assert.equal(ehVideo('https://exemplo.com/foto.jpg'), false)
  assert.equal(ehVideo('data:image/png;base64,AAAA'), false)
})
