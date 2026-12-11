// Ajustes do "Protótipo incorporado". Cada linha de Itens (Conteúdo) é "chave | valor"; as cores e a fonte vêm da Aparência
// do site; módulos e regras (Desempenho) usam as chaves "modulo.<nome>" e "regra.<nome>". O protótipo só aplica na tela.

import { lerPessoa } from '../../documento-do-site/equipe-e-agenda'

export const CHAVES_DE_CONTEUDO = {
  nome: 'name', slogan: 'tagline', desde: 'since', endereco: 'addr1', bairro: 'addr2', cep: 'cep', telefone: 'phone',
  horario: 'hours', instagram: 'insta', facebook: 'face', tiktok: 'tiktok', site: 'siteUrl',
} as const

export const MODULOS_DO_PROTOTIPO = ['agenda', 'instant', 'equipe', 'fidelidade', 'descontos', 'campanhas', 'whatsapp', 'avisos', 'anuncio', 'avaliacoes'] as const
export type ModuloDoPrototipo = (typeof MODULOS_DO_PROTOTIPO)[number]

export const REGRAS_DO_PROTOTIPO = {
  'prazo-profissional': 'offerMin', 'prazo-cliente': 'clientMin', 'limite-global': 'globalMin',
} as const

export interface TemaDoPrototipo { destaque?: string; fundo?: string; texto?: string; fonteTitulos?: string }

// Pessoa da equipe do site (nome, função e foto já pequena) para a agenda e o Desempenho mostrarem as mesmas pessoas.
export interface PessoaParaOPrototipo { id: string; n: string; pro: string; photo: string }

export interface MensagemDeConfiguracao {
  tipo: 'prumo-configuracao'
  site: Record<string, string | string[]>
  modulos: Record<string, boolean>
  regras: Record<string, number>
  fidelidade: { every?: number; validity?: number; reward?: string }
  anuncio: { secs?: number; clips?: number[] }
  equipe?: PessoaParaOPrototipo[]
  tema: TemaDoPrototipo
}

const SIM = /^(sim|ativo|ligado|true|1)$/i
const lista = (valor: string) => valor.split(/[,;]/).map((parte) => parte.trim()).filter(Boolean)
const numero = (valor: string) => { const n = Number(valor.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : undefined }

export function montarConfiguracaoDoPrototipo(itens: readonly string[] | undefined, tema: TemaDoPrototipo = {}): MensagemDeConfiguracao {
  const mensagem: MensagemDeConfiguracao = { tipo: 'prumo-configuracao', site: {}, modulos: {}, regras: {}, fidelidade: {}, anuncio: {}, tema }
  for (const linha of itens ?? []) {
    const corte = linha.indexOf('|')
    if (corte < 0) continue
    const chave = linha.slice(0, corte).trim().toLowerCase()
    const valor = linha.slice(corte + 1).trim()
    if (chave === 'profissional') {
      const pessoa = lerPessoa(valor)
      if (pessoa.nome && (mensagem.equipe?.length ?? 0) < 20) (mensagem.equipe ??= []).push({ id: pessoa.id, n: pessoa.nome.slice(0, 80), pro: pessoa.funcao.slice(0, 80), photo: pessoa.foto })
    } else if (chave in CHAVES_DE_CONTEUDO) mensagem.site[CHAVES_DE_CONTEUDO[chave as keyof typeof CHAVES_DE_CONTEUDO]] = valor
    else if (chave === 'comodidades') mensagem.site.amen = lista(valor)
    else if (chave === 'pagamento') mensagem.site.pay = lista(valor)
    else if (chave === 'anuncio.duracao') { const n = numero(valor); if (n !== undefined) mensagem.anuncio.secs = Math.max(5, Math.min(60, Math.round(n))) }
    else if (chave === 'anuncio.videos') { const ids = lista(valor).map(Number).filter((n) => Number.isInteger(n) && n >= 0); if (ids.length) mensagem.anuncio.clips = ids }
    else if (chave.startsWith('modulo.')) {
      const nome = chave.slice(7)
      if ((MODULOS_DO_PROTOTIPO as readonly string[]).includes(nome)) mensagem.modulos[nome] = SIM.test(valor)
    } else if (chave.startsWith('regra.')) {
      const nome = chave.slice(6)
      const n = numero(valor)
      if (nome in REGRAS_DO_PROTOTIPO && n !== undefined) mensagem.regras[REGRAS_DO_PROTOTIPO[nome as keyof typeof REGRAS_DO_PROTOTIPO]] = n
      else if (nome === 'fidelidade-a-cada' && n !== undefined) mensagem.fidelidade.every = n
      else if (nome === 'fidelidade-validade' && n !== undefined) mensagem.fidelidade.validity = n
      else if (nome === 'fidelidade-premio' && valor) mensagem.fidelidade.reward = valor
    }
  }
  return mensagem
}

// Só páginas que o próprio serviço entrega em /prototipos/ (com o modo "só o site" opcional): nunca endereço de terceiros.
export function destinoDoPrototipo(link: string | undefined) {
  const valor = (link ?? '').trim()
  return /^\/prototipos\/[A-Za-z0-9._-]+\.html(\?vista=site)?$/.test(valor) ? valor : ''
}

export const LINK_DO_PROTOTIPO_DO_GUNZEL = '/prototipos/gunzel-barber.html?vista=site'

// Ponto de partida do componente: dados reais da Gunzel (os mesmos do site) e os módulos ligados, com as regras que o protótipo já usa.
export const ITENS_PADRAO_DO_PROTOTIPO: readonly string[] = [
  'nome | Gunzel Barber',
  'slogan | Experiência que vai além do horário marcado',
  'desde | 2018',
  'endereco | Rua Lopez Trovão, 302',
  'bairro | Bairro Industrial · Novo Hamburgo/RS',
  'cep | 93320-500',
  'telefone | (51) 99204-4739',
  'horario | Horário a confirmar com a barbearia',
  'instagram | @gunzelbarber',
  'comodidades | Wi-fi, Estacionamento, Acessibilidade, Atende crianças',
  'pagamento | Dinheiro, Cartão de Crédito, Cartão de Débito',
  ...MODULOS_DO_PROTOTIPO.map((modulo) => `modulo.${modulo} | sim`),
  'profissional | Gustavo | | | | gustavo',
  'profissional | Jonathan | | | | jonathan',
  'profissional | Yuri | | | | yuri',
  'anuncio.duracao | 15',
  'regra.prazo-profissional | 5',
  'regra.prazo-cliente | 5',
  'regra.limite-global | 30',
]
