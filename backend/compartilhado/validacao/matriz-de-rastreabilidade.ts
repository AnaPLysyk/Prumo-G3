// Monta docs/gerados/MATRIZ_DE_RASTREABILIDADE.md: para cada operação da API, o caminho completo
// tela (arquivo do front) -> endpoint -> controlador -> serviço -> repositório -> tabela -> regra -> testes.
//
// O caminho é lido do próprio código, não escrito à mão: o controlador diz qual serviço chama, o serviço
// diz qual método do repositório chama, e o SQL do repositório diz a tabela. Quando algum elo não é
// encontrado, a célula traz "—" (e não um palpite). Rodar `npm run docs:operacoes` regrava o arquivo.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

export type OperacaoAuditada = {
  operacao: string
  classe: string
  motivo: string
  controlador: string | null
  consumidoresFront: string[]
  testesDaOperacao: string[]
}

type OpSwagger = { tags?: string[]; summary?: string }

const MODULOS: Record<string, string> = {
  Auth: 'Autenticação e conta',
  Users: 'Administração de contas',
  Sites: 'Sites: editor, publicação e exemplos',
  Editor: 'Geração de conteúdo por IA',
  Assistant: 'Assistente do site',
  Desempenho: 'Desempenho e medição',
  Contact: 'Contato do site publicado',
  Assinatura: 'Planos e assinatura',
  Comercial: 'Comercial e pagamentos (administração)',
  Servicos: 'Serviços contratados',
  Autorizacao: 'Autorização de edição',
}

function listar(dir: string, saida: string[] = []): string[] {
  if (!existsSync(dir)) return saida
  for (const nome of readdirSync(dir)) {
    const completo = join(dir, nome)
    if (statSync(completo).isDirectory()) listar(completo, saida)
    else if (completo.endsWith('.ts')) saida.push(completo)
  }
  return saida
}

// Corpo de um método de classe: do nome até o próximo método com a mesma indentação.
function corpoDoMetodo(texto: string, nome: string): string | null {
  const achado = new RegExp(`\\n  (?:async |private |public |static )*${nome}\\s*[(<]`).exec(texto)
  if (!achado) return null
  const resto = texto.slice(achado.index + 1)
  const proximo = /\n {2}(?:async |private |public |static )*\w+\s*[(<][^\n]*\{\s*\n/.exec(resto.slice(achado[0].length))
  return proximo ? resto.slice(0, achado[0].length + proximo.index) : resto
}

export function montarMatriz(raiz: string, swagger: { paths: Record<string, Record<string, OpSwagger>> }, operacoes: OperacaoAuditada[]): string {
  const arquivos = listar(join(raiz, 'backend'))
  const rel = (a: string) => relative(raiz, a).replace(/\\/g, '/')
  const texto = new Map(arquivos.map((a) => [rel(a), readFileSync(a, 'utf8')]))

  const arquivoDaClasse = (nome: string) => [...texto].find(([, t]) => new RegExp(`class ${nome}\\b`).test(t))?.[0]

  // Repositório de produção: o SQL só existe na classe Postgres.
  // O SQL de produção está nos arquivos de backend/compartilhado/banco/postgres/ (um por domínio).
  const postgres = [...texto].filter(([caminho]) => caminho.startsWith('backend/compartilhado/banco/postgres/')).map(([, conteudo]) => conteudo).join('\n')

  const tabelasDoMetodo = (metodo: string): string[] => {
    const corpo = corpoDoMetodo(postgres, metodo)
    if (!corpo) return []
    return [...new Set([...corpo.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+([a-z_]{3,})\b/g)].map((m) => m[1]))]
      .filter((t) => !['unnest', 'set', 'select', 'only', 'encerrado'].includes(t))
      .sort((a, b) => a.localeCompare(b, 'en'))
  }

  const linhasPorModulo = new Map<string, string[]>()
  const infra: string[] = []

  for (const op of operacoes) {
    const [metodo, rota] = op.operacao.split(' ')
    const meta = swagger.paths[rota]?.[metodo.toLowerCase()] ?? {}
    const tag = meta.tags?.[0] ?? 'Outros'

    // Elo 1 — controlador: região do arquivo entre este registro de rota e o próximo.
    let servico = '—'
    let repo = new Set<string>()
    let tabelas = new Set<string>()
    if (op.controlador && texto.has(op.controlador)) {
      const ctrl = texto.get(op.controlador)!
      const registros = [...ctrl.matchAll(/\bapp\.(?:get|post|put|patch|delete)\s*(?:<[^()]*>)?\s*\(\s*['"`](\/api\/v1[^'"`]*)['"`]/g)]
      const dele = registros.findIndex((r) => r[1].replace(/:(\w+)/g, '{$1}') === rota && ctrl.slice(r.index!, r.index! + 20).includes(metodo.toLowerCase()))
      if (dele >= 0) {
        const regiao = ctrl.slice(registros[dele].index!, registros[dele + 1]?.index ?? ctrl.length)
        // Serviços que o controlador usa: criados com `new` ou recebidos como parâmetro tipado.
        const instancias = new Map<string, string>([
          ...[...ctrl.matchAll(/(\w+)\??:\s*(Servico\w+|\w+Service)\b/g)].map((m): [string, string] => [m[1], m[2]]),
          ...[...ctrl.matchAll(/const\s+(\w+)\s*=\s*new\s+(\w+)\(/g)].map((m): [string, string] => [m[1], m[2]]),
        ])
        const chamadas = [...regiao.matchAll(/\b(\w+)\.(\w+)\(/g)].filter((m) => instancias.has(m[1]))
        const primeira = chamadas[0]
        if (primeira) {
          const classe = instancias.get(primeira[1])!
          const arquivo = arquivoDaClasse(classe)
          servico = `${arquivo ? arquivo.split('/').pop() : classe} › ${primeira[2]}`
          // Elo 2 — serviço: métodos do repositório que o método do serviço chama.
          const corpo = arquivo ? corpoDoMetodo(texto.get(arquivo)!, primeira[2]) : null
          for (const m of corpo?.matchAll(/\brepositorio\.(\w+)\(/g) ?? []) repo.add(m[1])
        }
        // Rotas que falam direto com o repositório (sem serviço).
        for (const m of regiao.matchAll(/\brepositorio\.(\w+)\(/g)) repo.add(m[1])
      }
      for (const r of repo) for (const t of tabelasDoMetodo(r)) tabelas.add(t)
    }

    const telas = op.consumidoresFront.length ? op.consumidoresFront.map((f) => f.replace('frontend/', '')).join('<br>') : op.classe === 'infraestrutura' ? 'sondas da hospedagem' : '— (' + op.classe + ')'
    const testes = op.testesDaOperacao.length
      ? `${op.testesDaOperacao.length}: ${op.testesDaOperacao.slice(0, 3).map((t) => t.replace('tests/', '')).join(', ')}${op.testesDaOperacao.length > 3 ? '…' : ''}`
      : '—'
    const linha = `| ${telas} | \`${metodo} ${rota.replace('/api/v1', '')}\` | ${op.controlador?.split('/').pop() ?? '—'} | ${servico} | ${[...repo].sort((a, b) => a.localeCompare(b, 'en')).join(', ') || '—'} | ${[...tabelas].sort((a, b) => a.localeCompare(b, 'en')).join(', ') || '—'} | ${meta.summary ?? '—'} | ${testes} |`

    if (tag === 'Health') infra.push(linha)
    else {
      const nome = MODULOS[tag] ?? tag
      linhasPorModulo.set(nome, [...(linhasPorModulo.get(nome) ?? []), linha])
    }
  }

  const cabecalho = '| Tela (arquivo do front) | Endpoint | Controlador | Serviço › método | Repositório (métodos) | Tabelas | Regra de negócio | Testes |\n|---|---|---|---|---|---|---|---|'
  const partes = [
    '# Matriz de rastreabilidade',
    '',
    'Gerada por `npm run docs:operacoes` a partir do código. Não edite à mão: mude o código e regrave.',
    '',
    'Como ler: **Tela** → **Endpoint** → **Controlador** (contrato HTTP) → **Serviço** (regra) → **Repositório** (persistência) → **Tabela** → **Regra de negócio** (o `summary` do Swagger) → **Testes** que citam a rota. `—` quer dizer que o elo não foi encontrado no código; isso não prova que ele não existe.',
    '',
    'O repositório é um só (entrada em `backend/compartilhado/banco/repositorio-plataforma.ts`, um arquivo por domínio em `em-memoria/` e `postgres/`): em memória nos testes e PostgreSQL em produção. As tabelas vêm do SQL da classe PostgreSQL. A coluna de testes conta arquivos que citam a rota; teste não é consumidor funcional.',
    '',
  ]
  for (const [modulo, linhas] of [...linhasPorModulo].sort((a, b) => a[0].localeCompare(b[0], 'pt'))) {
    partes.push(`## ${modulo}`, '', cabecalho, ...linhas, '')
  }
  partes.push('## Infraestrutura (sondas de saúde)', '', 'Detalhes de hospedagem, banco e deploy ficam em `docs/INFRAESTRUTURA.md`, separados dos módulos de negócio.', '', cabecalho, ...infra, '')
  return partes.join('\n')
}
