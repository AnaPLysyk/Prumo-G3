import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { criarFluxosPrumoG3, criarIdentidadePrumoG3 } from '../../../../../../backend/sites-gerados/modelos-e-exemplos/assistente-prumo-g3.ts'
import { criarPortfolioInicialEmBranco } from '../../../../../../backend/sites-gerados/modelos-e-exemplos/semente-portfolio.ts'
import { publicarAssistente } from '../../../../../../backend/sites-gerados/assistente-do-site/servico-assistente.ts'
import { contextosDoPortfolio, validarFluxosAssistente } from '../../../../../../backend/sites-gerados/assistente-do-site/migracao-legada.ts'
import { answerFromPortfolio, normalizarTexto } from '../../../../../../backend/sites-gerados/assistente-do-site/motor-de-respostas.ts'

const doc = JSON.parse(readFileSync(new URL('../../../../../../backend/sites-gerados/modelos-e-exemplos/modelo-studio.json', import.meta.url),'utf8'))
const portfolio = criarPortfolioInicialEmBranco()
portfolio.website = doc
const identity = criarIdentidadePrumoG3()
portfolio.assistant = { ...portfolio.assistant, greeting:identity.welcomeMessage, suggestions:identity.suggestions, identity, flows:criarFluxosPrumoG3(), contexts:[], enabled:true, usePortfolioKnowledge:false, testCases:[] }
portfolio.assistant.published = publicarAssistente(portfolio)
test('site studio usa seções e elementos editáveis e fluxos válidos',()=>{
 assert.equal(doc.paginas[0].secoes.length,7)
 assert.equal(portfolio.assistant.flows.length,15)
 assert.deepEqual(validarFluxosAssistente(portfolio.assistant.flows,[]),[])
 assert.ok(portfolio.assistant.flows.some(f=>f.blocks.some(b=>b.type==='condicao')))
 assert.ok(doc.paginas[0].secoes.some(s=>s.componentes.some(c=>c.tipo==='marca-animada')))
})
for(const [pergunta,trecho] of [
 ['O que é o Prumo G3?','editor visual'],['Como criar um site?','Meus sites'],['Quero um portfólio','competências'],['Quero criar um cardápio','WhatsApp'],['Como criar um site institucional?','vitrine de produtos'],['Como mudar as cores?','Aparência'],['Como testar no celular?','resolução'],['Como funciona o assistente?','condições'],['Como publicar?','Visitar'],['Quanto custa?','condições vigentes'],['Qual tipo de site devo escolher?','Institucional']
]) test('Studio responde: '+pergunta,()=>{const r=answerFromPortfolio(pergunta,portfolio);assert.ok(!r.fallbackReason,r.reply);assert.ok(normalizarTexto(r.reply).includes(normalizarTexto(trecho)),r.reply)})
test('Studio não inventa resposta a assunto externo',()=>{const r=answerFromPortfolio('Qual é a capital da Islândia?',portfolio);assert.ok(r.fallbackReason);assert.ok(normalizarTexto(r.reply).includes('ainda nao tenho'))})

test('contexto de contato do assistente não escreve rótulos vazios quando o perfil não tem contato', () => {
  const vazio = criarPortfolioInicialEmBranco()
  vazio.profile = { ...vazio.profile, email: '', linkedin: '', github: '' }
  const semContato = contextosDoPortfolio(vazio).find((contexto) => contexto.id === 'portfolio-contato')
  assert.equal(semContato.content, 'Nenhum contato público cadastrado.')

  vazio.profile = { ...vazio.profile, email: 'dona@exemplo.test' }
  const comEmail = contextosDoPortfolio(vazio).find((contexto) => contexto.id === 'portfolio-contato')
  assert.equal(comEmail.content, 'Contato: dona@exemplo.test.')
})
