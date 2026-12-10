// A demonstração do Prumo QA é pública. Este teste varre os arquivos dela atrás de dado que não
// pode estar lá (caminho de máquina, segredo, e-mail ou domínio reais) e acusa o arquivo e o trecho.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const pasta = 'frontend/sites-gerados/demonstracoes/prumo-qa'
const ehTexto = (a) => /\.(js|css|html|json|md|svg|txt|mjs)$/.test(a)

function listar(dir) {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome)
    return statSync(caminho).isDirectory() ? listar(caminho) : [caminho]
  })
}

const proibidos = [
  ['caminho de máquina', /[A-Za-z]:\Users\|[A-Za-z]:\/Users\/|\/Users\/[a-z]|\/home\/[a-z]/],
  ['conexão de banco', /postgres(ql)?:\/\/[^\s"']+@/],
  ['chave privada', /BEGIN (RSA |EC )?PRIVATE KEY/],
  ['token de provedor', /\b(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b/],
  ['e-mail real', /[\w.+-]+@(gmail|hotmail|outlook|yahoo|icloud)\.com/i],
  ['CPF', /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/],
]

test('a demonstração do Prumo QA não carrega dado real nem interno', () => {
  const achados = []
  for (const arquivo of listar(pasta).filter((a) => ehTexto(a) && !a.includes(`${pasta}/vendor`) && !a.includes(`${pasta}\vendor`))) {
    const texto = readFileSync(arquivo, 'utf8')
    for (const [rotulo, padrao] of proibidos) {
      const m = texto.match(padrao)
      if (m) achados.push(`${arquivo}: ${rotulo} (${m[0].slice(0, 40)})`)
    }
  }
  assert.deepEqual(achados, [])
})

test('a gravação da demonstração só usa e-mails e endereços fictícios', () => {
  const ponte = readFileSync(join(pasta, 'ponte.js'), 'utf8')
  const emails = new Set(ponte.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [])
  for (const email of emails) assert.match(email, /\.test$|\.invalid$/, `e-mail que não é fictício: ${email}`)
  const urls = new Set(ponte.match(/https?:\/\/[^"\\s)]+/g) ?? [])
  for (const url of urls) assert.match(url, /\.invalid(\/|$)/, `URL que não é fictícia: ${url}`)
})
