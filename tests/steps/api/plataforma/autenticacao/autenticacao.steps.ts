import { expect } from '@playwright/test'
import { Dado, Quando, Entao } from '../../../../fixtures'
import { consultar, postar } from '../../../../utils/api/cliente-api'
import { CODIGO_DE_EMAIL_DE_TESTE, SENHA_PADRAO, gerarEmailDeTeste } from '../../../../utils/autenticacao/conta-de-teste'

Dado('que uma pessoa pediu cadastro com o nome {string}', async ({ request, conta }, nome: string) => {
  conta.email = gerarEmailDeTeste('cadastro')
  conta.senha = SENHA_PADRAO
  const pedido = await postar(request, '/auth/register', { nome, email: conta.email, password: conta.senha })
  expect(pedido.status, JSON.stringify(pedido.corpo)).toBeLessThan(300)
})

Quando('ela confirma o código de e-mail recebido', async ({ request, conta }) => {
  const verificacao = await postar(request, '/auth/register/verify', { email: conta.email, codigo: CODIGO_DE_EMAIL_DE_TESTE })
  conta.token = verificacao.corpo?.accessToken ?? ''
})

Entao('a API devolve um token de acesso', async ({ conta }) => {
  expect(conta.token).not.toBe('')
})

Entao('a consulta da conta com esse token devolve o nome {string}, o e-mail do cadastro e o papel {string}',
  async ({ request, conta }, nome: string, papel: string) => {
    const dadosDaConta = await consultar(request, '/auth/me', conta.token)
    expect(dadosDaConta.status, `Reconsulta do cadastro: ${JSON.stringify(dadosDaConta.corpo)}`).toBe(200)
    expect(dadosDaConta.corpo).toMatchObject({ nome, email: conta.email, papel })
  })

// Usado também pelos cenários de UI: a conta nasce pela API e a tela só precisa entrar com ela.
Dado('que existe uma conta verificada', async ({ request, conta }) => {
  conta.email = gerarEmailDeTeste('sessao')
  conta.senha = SENHA_PADRAO
  await postar(request, '/auth/register', { nome: 'Dona da Sessão', email: conta.email, password: conta.senha })
  const verificacao = await postar(request, '/auth/register/verify', { email: conta.email, codigo: CODIGO_DE_EMAIL_DE_TESTE })
  conta.token = verificacao.corpo?.accessToken ?? ''
  expect(conta.token, 'o cadastro precisa devolver token').not.toBe('')
})
