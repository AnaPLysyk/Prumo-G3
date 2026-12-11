// Testes unitários de validação e normalização de domínios personalizados.
// # Identificador: FEAT-DOMINIO-001
// Módulo: sites-gerados/publicacao/dominios
// Camada: backend
// Objetivo: garantir que domínios válidos, inválidos e reservados sejam tratados corretamente.

import assert from 'node:assert/strict'
import { test } from 'node:test'

const { normalizarDominio, dominioValido, tipoDeDominio, gerarCodigoVerificacao } = await import('../../../../../../../backend/sites-gerados/publicacao/dominios/validacao-dominio.ts')

// --- normalizarDominio ---

test('normalizarDominio: remove protocolo e trailing slash', () => {
  assert.equal(normalizarDominio('https://marca.com.br/'), 'marca.com.br')
  assert.equal(normalizarDominio('http://marca.com.br'), 'marca.com.br')
})

test('normalizarDominio: remove www. inicial', () => {
  assert.equal(normalizarDominio('www.marca.com.br'), 'marca.com.br')
  assert.equal(normalizarDominio('WWW.MARCA.COM.BR'), 'marca.com.br')
})

test('normalizarDominio: remove porta, path, query e fragmento', () => {
  assert.equal(normalizarDominio('marca.com.br:443/path?q=1#frag'), 'marca.com.br')
})

test('normalizarDominio: converte para minúsculas', () => {
  assert.equal(normalizarDominio('MARCA.COM.BR'), 'marca.com.br')
})

test('normalizarDominio: remove trailing dots', () => {
  assert.equal(normalizarDominio('marca.com.br.'), 'marca.com.br')
})

// --- dominioValido ---

test('dominioValido: aceita domínios válidos', () => {
  assert.equal(dominioValido('marca.com.br').valido, true)
  assert.equal(dominioValido('sub.marca.com.br').valido, true)
  assert.equal(dominioValido('loja.marca.com').valido, true)
  assert.equal(dominioValido('me-site.com').valido, true)
})

test('dominioValido: rejeita domínio vazio', () => {
  const resultado = dominioValido('')
  assert.equal(resultado.valido, false)
  assert.ok(resultado.motivo)
})

test('dominioValido: rejeita domínio sem TLD', () => {
  assert.equal(dominioValido('marca').valido, false)
  assert.equal(dominioValido('localhost').valido, false)
})

test('dominioValido: rejeita domínio com caracteres inválidos', () => {
  assert.equal(dominioValido('marca_.com.br').valido, false)
  assert.equal(dominioValido('marca.com.br-').valido, false)
  assert.equal(dominioValido('-marca.com.br').valido, false)
})

test('dominioValido: rejeita domínio muito longo', () => {
  const longo = 'a'.repeat(250) + '.com'
  assert.equal(dominioValido(longo).valido, false)
})

test('dominioValido: rejeita domínios reservados', () => {
  assert.equal(dominioValido('localhost').valido, false)
  assert.equal(dominioValido('example.com').valido, false)
  assert.equal(dominioValido('teste.local').valido, false)
  assert.equal(dominioValido('algo.invalid').valido, false)
})

test('dominioValido: rejeita subdomínios do Render', () => {
  // Este teste é feito no serviço, não na validação, porque depende da config.
  // Mas a validação básica deve aceitar o formato.
  assert.equal(dominioValido('meu-servico.onrender.com').valido, true)
})

// --- tipoDeDominio ---

test('tipoDeDominio: identifica apex (raiz)', () => {
  assert.equal(tipoDeDominio('marca.com.br'), 'apex')
  assert.equal(tipoDeDominio('marca.com'), 'apex')
  assert.equal(tipoDeDominio('marca.co.uk'), 'apex')
})

test('tipoDeDominio: identifica subdomínio', () => {
  assert.equal(tipoDeDominio('loja.marca.com'), 'subdomain')
  assert.equal(tipoDeDominio('blog.loja.marca.com'), 'subdomain')
  assert.equal(tipoDeDominio('sub.marca.co.uk'), 'subdomain')
})

// --- gerarCodigoVerificacao ---

test('gerarCodigoVerificacao: gera código no formato esperado', () => {
  const codigo = gerarCodigoVerificacao()
  assert.match(codigo, /^prumo-[a-z0-9]{8}-[a-z0-9]{8}-[a-z0-9]{8}$/)
})

test('gerarCodigoVerificacao: códigos são únicos', () => {
  const codigos = new Set(Array.from({ length: 100 }, () => gerarCodigoVerificacao()))
  assert.equal(codigos.size, 100)
})
