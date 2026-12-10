// Dados e ajustes de conta usados pelos testes de autenticação (API e UI).

export const SENHA_PADRAO = 'senha-segura-123'
// O ambiente de teste aceita este código de e-mail em qualquer cadastro.
export const CODIGO_DE_EMAIL_DE_TESTE = '123456'

export function gerarEmailDeTeste(prefixo: string) {
  return `${prefixo}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@teste.local`
}

// Devolve o mesmo token com o "exp" no passado: a assinatura continua a original, então o
// navegador guarda algo que parece uma sessão válida mas já passou das 2 horas.
export function vencerToken(token: string) {
  const [cabecalho, carga, assinatura] = token.split('.')
  const dados = JSON.parse(Buffer.from(carga, 'base64url').toString('utf8'))
  dados.exp = Math.floor(Date.now() / 1000) - 60
  return `${cabecalho}.${Buffer.from(JSON.stringify(dados)).toString('base64url')}.${assinatura}`
}
