import { criarComponente, criarSite, idNovo, type AparenciaDoSite, type ComponenteDoSite, type SecaoDoSite, type WebsiteDocument } from '../documento-do-site/modelo-site'

// Gunzel Barber (Novo Hamburgo/RS): primeiro cliente comercial. Dados conferidos na página da barbearia no AppBarber
// em 10/12/2026 e na referência visual docs/prototipos/gunzel-barber/. Nada aqui é inventado: o que ainda não foi
// informado (horário de funcionamento, fotos, avaliações) fica de fora ou marcado como "a confirmar".
// A agenda é demonstrativa: não grava atendimento real nem envia WhatsApp.

const WHATSAPP = '5551992044739'
const ENDERECO = 'Rua Lopez Trovão, 302 · Bairro Industrial · Novo Hamburgo/RS · CEP 93320-500'
const INSTAGRAM = 'https://www.instagram.com/gunzelbarber/'
const OURO = '#c9a46a'

type Tipo = 'cortes' | 'combos' | 'acabamento' | 'coloracao'
// [id, nome, preço em reais (null = consultar), duração em minutos, "a partir de" ou valor fixo]
const SERVICOS: ReadonlyArray<[string, string, number | null, number, 'from' | 'fixed' | 'consult', Tipo]> = [
  ['s19', 'Corte Simples', 40, 30, 'from', 'cortes'],
  ['s4', 'Corte Degradê', 45, 45, 'from', 'cortes'],
  ['s11', 'Corte Degradê Navalhado', 50, 60, 'from', 'cortes'],
  ['s7', 'Corte Degradê + Freestyle', 45, 60, 'fixed', 'cortes'],
  ['s14', 'Corte Degradê Navalhado + Freestyle', 50, 75, 'from', 'cortes'],
  ['s2', 'Corte bald (careca)', 30, 15, 'from', 'cortes'],
  ['s18', 'Corte Fraldinha (1 a 3 anos)', 35, 30, 'from', 'cortes'],
  ['s3', 'CORTE DA CASA', 70, 120, 'fixed', 'combos'],
  ['s20', 'Corte Simples + Barba', 55, 60, 'from', 'combos'],
  ['s5', 'Corte Degradê + Barba', 60, 75, 'fixed', 'combos'],
  ['s6', 'Corte Degradê + Barba + Sobrancelha', 65, 75, 'from', 'combos'],
  ['s8', 'Corte Degradê + Freestyle + Barba', 55, 90, 'from', 'combos'],
  ['s9', 'Corte Degradê + Freestyle + Sobrancelha', 50, 60, 'from', 'combos'],
  ['s10', 'Corte Degradê + Sobrancelha', null, 45, 'consult', 'combos'],
  ['s12', 'Corte Degradê Navalhado + Barba', 65, 90, 'from', 'combos'],
  ['s13', 'Corte Degradê Navalhado + Barba + Sobrancelha', 70, 90, 'from', 'combos'],
  ['s15', 'Corte Degradê Navalhado + Freestyle + Barba', 65, 105, 'from', 'combos'],
  ['s16', 'Corte Degradê Navalhado + Freestyle + Sobrancelha', 55, 75, 'from', 'combos'],
  ['s17', 'Corte Degradê Navalhado + Sobrancelha', 55, 60, 'from', 'combos'],
  ['s1', 'Barba', 40, 30, 'from', 'acabamento'],
  ['s22', 'Sobrancelha', 10, 15, 'from', 'acabamento'],
  ['s0', '+ platinado', 120, 30, 'from', 'coloracao'],
  ['s21', 'Luzes', 140, 15, 'from', 'coloracao'],
]
const CATEGORIAS: ReadonlyArray<[Tipo, string]> = [['cortes', 'Cortes'], ['combos', 'Combos'], ['acabamento', 'Barba e acabamento'], ['coloracao', 'Coloração']]
const EQUIPE = ['Gustavo', 'Jonathan', 'Yuri']

const reais = (valor: number) => `R$ ${valor.toFixed(2).replace('.', ',')}`
const linhaDoServico = ([, nome, preco, duracao, tipo]: (typeof SERVICOS)[number]) =>
  `${nome} · ${duracao} min${tipo === 'from' ? ' · a partir de' : ''} | ${preco === null ? 'Consultar' : reais(preco)}`

function componente(tipo: ComponenteDoSite['tipo'], campos: Partial<ComponenteDoSite>): ComponenteDoSite {
  return { ...criarComponente(tipo), exemplo: false, ...campos }
}

// Cada seção fixa o preto, o branco e o dourado: o fundo da página não depende de variações do estilo inicial.
const ESTILO_DA_SECAO = {
  tipoDeFundo: 'solido',
  corDeFundo: '#0a0a0a',
  corDoTexto: '#ececec',
  corDosTitulos: '#ffffff',
  corDoCard: '#141414',
  corDaBorda: '#3a3226',
} as const

function secao(titulo: string, ancora: string, componentes: ComponenteDoSite[]): SecaoDoSite {
  return { id: ancora, titulo, visivel: true, estilo: { ...ESTILO_DA_SECAO }, componentes }
}

export function criarSiteGunzelBarber(): WebsiteDocument {
  const base = criarSite('servicos', 'barbearia', 'Gunzel Barber')
  const aparencia: AparenciaDoSite = {
    ...base.aparencia,
    tipoDeFundo: 'solido',
    corDeFundo: '#0a0a0a',
    corDoCard: '#141414',
    corDaBorda: '#3a3226',
    corDoTexto: '#ececec',
    corDosTitulos: '#ffffff',
    corDeDestaque: OURO,
    corDoBotao: OURO,
    corDoLink: OURO,
    fonteDosTitulos: 'condensada',
    composicao: 'minimalista',
    raioDaBorda: 4,
    // Preto de ponta a ponta: o destaque dourado só aparece em botões, links e detalhes.
    inicioDoDegrade: '#1a1710',
    fimDoDegrade: '#0a0a0a',
    corSobreposta: '#000000',
    opacidadeSobreposta: 0,
    varianteDoHero: 'centralizado',
    varianteDoCabecalho: 'solido',
    divisorDeSecao: 'reto',
    estiloDosCards: 'borda',
    estiloDosBotoes: 'quadrado',
  }
  const secoes: SecaoDoSite[] = [
    secao('Início', 'gunzel-inicio', [
      componente('titulo', { titulo: 'GUNZEL BARBER' }),
      componente('texto', { texto: 'Experiência que vai além do horário marcado. Barbearia em Novo Hamburgo desde 2018.' }),
      componente('botao', { titulo: 'Agendar horário', link: '#gunzel-agenda' }),
    ]),
    secao('Serviços e valores', 'gunzel-servicos', [
      componente('titulo', { titulo: 'SERVIÇOS E VALORES' }),
      ...CATEGORIAS.map(([chave, nome]) =>
        componente('tabela', { titulo: nome, itens: SERVICOS.filter((servico) => servico[5] === chave).map(linhaDoServico) })),
    ]),
    secao('Profissionais', 'gunzel-equipe', [
      componente('equipe', { titulo: 'Conheça a equipe', itens: EQUIPE.map((nome) => `${nome} | Barbeiro`) }),
    ]),
    secao('Agendamento', 'gunzel-agenda', [
      componente('titulo', { titulo: 'NO SEU TEMPO.' }),
      componente('formulario', {
        titulo: 'Escolha seu atendimento',
        agendamento: {
          demonstrativo: true,
          abertura: '09:00',
          fechamento: '19:00',
          dias: [1, 2, 3, 4, 5, 6],
          intervalo: 15,
          whatsapp: WHATSAPP,
          servicos: SERVICOS.map(([id, nome, preco, duracao]) => ({ id, nome, precoCentavos: Math.round((preco ?? 0) * 100), duracao })),
          profissionais: EQUIPE.map((nome) => ({ id: nome.toLowerCase(), nome })),
        },
      }),
    ]),
    secao('Localização e contato', 'gunzel-local', [
      componente('mapa', { titulo: 'Como chegar', texto: ENDERECO, subtitulo: 'Horário de funcionamento a confirmar com a barbearia' }),
      componente('lista', { titulo: 'Comodidades', itens: ['Wi-fi', 'Estacionamento', 'Acessibilidade', 'Atende crianças'] }),
      componente('lista', { titulo: 'Formas de pagamento', itens: ['Dinheiro', 'Cartão de Crédito', 'Cartão de Débito'] }),
      componente('contato', { titulo: 'Fale com a Gunzel', texto: '(51) 99204-4739', link: `https://wa.me/${WHATSAPP}` }),
      componente('link', { titulo: 'Seguir', link: INSTAGRAM }),
    ]),
  ]
  return {
    ...base,
    nome: 'Gunzel Barber',
    paginas: [{ id: idNovo('pagina'), titulo: 'Início', slug: '/', secoes }],
    aparencia,
  }
}
