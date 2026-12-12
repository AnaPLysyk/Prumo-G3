import { criarComponente, criarSite, idNovo, type AparenciaDoSite, type ComponenteDoSite, type SecaoDoSite, type WebsiteDocument } from '../documento-do-site/modelo-site'

// Gunzel Barber (Novo Hamburgo/RS): primeiro cliente comercial. Dados conferidos na página da barbearia no AppBarber
// em 10/12/2026 e na referência visual docs/prototipos/gunzel-barber/. Nada aqui é inventado: o que ainda não foi
// informado (horário de funcionamento, fotos, avaliações) fica de fora ou marcado como "a confirmar".
// A agenda é demonstrativa: não grava atendimento real nem envia WhatsApp.

const WHATSAPP = '5551992044739'
const ENDERECO = 'Rua Lopez Trovão, 302 · Bairro Industrial · Novo Hamburgo/RS · CEP 93320-500'
const INSTAGRAM = 'https://www.instagram.com/gunzelbarber/'
const OURO = '#b8935a'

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
  corDeFundo: '#0b0a09',
  corDoTexto: '#efe6d6',
  corDosTitulos: '#efe6d6',
  corDoCard: '#141210',
  corDaBorda: '#2a2621',
} as const

function secao(titulo: string, ancora: string, componentes: ComponenteDoSite[]): SecaoDoSite {
  return { id: ancora, titulo, visivel: true, estilo: { ...ESTILO_DA_SECAO }, componentes }
}

// Fotos e vídeos da barbearia guardados na biblioteca da conta (no banco). O site só guarda a referência curta de cada um
// (/api/v1/midias/<id>); trocar o arquivo na biblioteca troca no site inteiro.
export interface MidiaDaGunzel {
  grupo: string
  id: string
  nome: string
  descricao: string
  categoria: 'foto' | 'video'
}
const referenciaDaMidia = (midia: MidiaDaGunzel) => `/api/v1/midias/${midia.id}${midia.categoria === 'video' ? '?c=video' : ''}`
const doGrupo = (midias: readonly MidiaDaGunzel[], grupo: string) => {
  const vistas = new Set<string>()
  return midias.filter((midia) => midia.grupo === grupo && !vistas.has(midia.id) && vistas.add(midia.id))
}
const galeriaDe = (titulo: string, lista: readonly MidiaDaGunzel[]) => {
  const [primeira, ...resto] = lista.map(referenciaDaMidia)
  return componente('galeria', { titulo, midia: primeira ?? '', itens: resto })
}

const aberturaEmQuebraCabeca = (midias: readonly MidiaDaGunzel[]) => {
  const fotos = [...doGrupo(midias, 'feed'), ...doGrupo(midias, 'cortes')].slice(0, 30)
  if (!fotos.length) return undefined
  return { ...galeriaDe('Fotos da Gunzel', fotos), formato: 'quebra-cabeca' as const, decorativa: true }
}

// Seções de fotos e vídeos, na ordem em que aparecem no site. Só entra o grupo que tem mídia.
export function secoesDeMidiaDaGunzel(midias: readonly MidiaDaGunzel[]): SecaoDoSite[] {
  const grupos: Array<[string, string, string, string, string]> = [
    ['gunzel-cortes', 'Cortes', 'cortes', 'NOSSOS CORTES', 'Cortes da Gunzel'],
    ['gunzel-reels', 'Reels', 'reels', 'REELS', 'Reels da Gunzel'],
    ['gunzel-destaques', 'Destaques', 'destaques', 'DESTAQUES', 'Destaques da Gunzel'],
    ['gunzel-dia-a-dia', 'No dia a dia', 'feed', 'NO DIA A DIA', 'Dia a dia na Gunzel'],
  ]
  return grupos.flatMap(([ancora, nome, grupo, titulo, rotulo]) => {
    const lista = doGrupo(midias, grupo)
    if (!lista.length) return []
    return [secao(nome, ancora, [
      componente('titulo', { titulo }),
      componente('texto', { texto: lista.some((midia) => midia.categoria === 'video') ? 'Toque para assistir.' : 'Toque em uma foto para ampliar.' }),
      galeriaDe(rotulo, lista),
    ])]
  })
}

const itensDaEquipe = (midias: readonly MidiaDaGunzel[]) => EQUIPE.map((nome) => {
  const foto = doGrupo(midias, 'equipe').find((midia) => midia.nome.includes(nome))
  return foto ? `${nome} | Barbeiro | | ${referenciaDaMidia(foto)}` : `${nome} | Barbeiro`
})

const temMidiaDaBiblioteca = (website: WebsiteDocument) => JSON.stringify(website.paginas).includes('/api/v1/midias/')

const idDaReferencia = (referencia: string) => referencia.match(/^\/api\/v1\/midias\/([^?]+)/)?.[1]

function atualizarReelsAntigos(website: WebsiteDocument, midias: readonly MidiaDaGunzel[], idsDeReelsAntigos: ReadonlySet<string>) {
  if (!idsDeReelsAntigos.size) return undefined
  const novosReels = doGrupo(midias, 'reels')
  if (!novosReels.length) return undefined
  const novaGaleria = galeriaDe('Reels da Gunzel', novosReels)
  let mudou = false
  const paginas = website.paginas.map((pagina) => ({
    ...pagina,
    secoes: pagina.secoes.map((secaoAtual) => {
      if (secaoAtual.id !== 'gunzel-reels') return secaoAtual
      let mudouNaSecao = false
      const componentes = secaoAtual.componentes.map((item) => {
        if (item.tipo !== 'galeria') return item
        const referencias = [item.midia, ...item.itens].filter(Boolean)
        const ids = referencias.map(idDaReferencia)
        if (!ids.length || ids.some((id) => !id || !idsDeReelsAntigos.has(id))) return item
        const novasReferencias = [novaGaleria.midia, ...novaGaleria.itens]
        if (referencias.length === novasReferencias.length && referencias.every((valor, indice) => valor === novasReferencias[indice])) return item
        mudou = true
        mudouNaSecao = true
        return { ...item, midia: novaGaleria.midia, itens: novaGaleria.itens }
      })
      return mudouNaSecao ? { ...secaoAtual, componentes } : secaoAtual
    }),
  }))
  return mudou ? { ...website, paginas } : undefined
}

// Site da Gunzel que ainda não usa a biblioteca: ganha as fotos da equipe e as seções de cortes, reels, destaques e dia a dia,
// depois da equipe. Só acrescenta; nada do que a pessoa escreveu é trocado ou apagado. Devolve undefined quando não há o que fazer.
export function incluirMidiasNoSiteGunzel(website: WebsiteDocument, midias: readonly MidiaDaGunzel[], idsDeReelsAntigos: ReadonlySet<string> = new Set()): WebsiteDocument | undefined {
  if (!midias.length) return undefined
  if (temMidiaDaBiblioteca(website)) return atualizarReelsAntigos(website, midias, idsDeReelsAntigos)
  const pagina = website.paginas.find((item) => item.secoes.some((candidata) => candidata.id === 'gunzel-equipe'))
  if (!pagina) return undefined
  const idsExistentes = new Set(pagina.secoes.map((secao) => secao.id))
  const novas = secoesDeMidiaDaGunzel(midias).filter((secao) => !idsExistentes.has(secao.id))
  const mosaico = aberturaEmQuebraCabeca(midias)
  const fotos = itensDaEquipe(midias)
  // Insere as seções de mídia após a última seção fixa antes delas (carteira > avaliações > equipe).
  const ancoraDeInsercao = ['gunzel-carteira', 'gunzel-avaliacoes', 'gunzel-equipe'].find((id) => pagina.secoes.some((s) => s.id === id)) ?? 'gunzel-equipe'
  const secoes = pagina.secoes.flatMap((atual) => {
    const ehEquipe = atual.id === 'gunzel-equipe'
    let componentes = ehEquipe ? atual.componentes.map((item) => (item.tipo === 'equipe' && item.itens.every((linha) => linha.split('|').length < 4) ? { ...item, itens: fotos } : item)) : atual.componentes
    // Um rascunho criado antes da importação não tem o mosaico. Complete a abertura
    // sem substituir os textos, estilos ou galerias que a pessoa já configurou.
    if (atual.id === 'gunzel-inicio' && mosaico && !componentes.some((item) => item.tipo === 'galeria')) {
      componentes = [mosaico, ...componentes]
    }
    const resultado = [{ ...atual, componentes }]
    if (atual.id === ancoraDeInsercao) resultado.push(...novas)
    return resultado
  })
  return { ...website, paginas: website.paginas.map((item) => (item === pagina ? { ...item, secoes } : item)) }
}

export function criarSiteGunzelBarber(midias: readonly MidiaDaGunzel[] = []): WebsiteDocument {
  const base = criarSite('servicos', 'barbearia', 'Gunzel Barber')
  const mosaicoDaAbertura = aberturaEmQuebraCabeca(midias)
  const aparencia: AparenciaDoSite = {
    ...base.aparencia,
    tipoDeFundo: 'solido',
    corDeFundo: '#0b0a09',
    corDoCard: '#141210',
    corDaBorda: '#2a2621',
    corDoTexto: '#efe6d6',
    corDosTitulos: '#efe6d6',
    corDeDestaque: OURO,
    corDoBotao: OURO,
    corDoLink: OURO,
    fonteDosTitulos: 'gotica',
    composicao: 'minimalista',
    raioDaBorda: 4,
    // Preto de ponta a ponta: o destaque dourado só aparece em botões, links e detalhes.
    inicioDoDegrade: '#1a1710',
    fimDoDegrade: '#0b0a09',
    corSobreposta: '#000000',
    opacidadeSobreposta: 0,
    varianteDoHero: 'fundo-cheio',
    varianteDoCabecalho: 'transparente',
    divisorDeSecao: 'reto',
    estiloDosCards: 'borda',
    estiloDosBotoes: 'cheio',
    larguraDaPagina: 'total',
    larguraMaxima: 2000,
    fundoUniforme: true,
    escalaDeTexto: 'grande',
    pesoDosTitulos: 700,
    alturaDaLinha: 120,
  }
  const secoes: SecaoDoSite[] = [
    secao('Início', 'gunzel-inicio', [
      ...(mosaicoDaAbertura ? [mosaicoDaAbertura] : []),
      componente('titulo', { 
        titulo: 'GUNZEL BARBER',
        estilo: { 
          tamanhoDoTexto: 100, 
          alinhamento: 'centro',
        }
      }),
      componente('titulo', { 
        titulo: 'Experiência que vai além do horário marcado.',
        estilo: { 
          tamanhoDoTexto: 180, 
          alinhamento: 'centro',
        }
      }),
    ]),
    secao('Serviços', 'gunzel-servicos', [
      componente('titulo', { 
        titulo: 'Serviços',
        estilo: { tamanhoDoTexto: 140, alinhamento: 'centro' }
      }),
      componente('tabela', {
        titulo: '',
        formato: 'abas',
        abas: CATEGORIAS.map(([chave, nome]) => ({
          titulo: nome,
          itens: SERVICOS.filter((servico) => servico[5] === chave).map(linhaDoServico),
        })),
        estilo: { estiloDosCards: 'borda' }
      }),
    ]),
    secao('Equipe', 'gunzel-equipe', [
      componente('titulo', {
        titulo: 'A equipe.',
        estilo: { tamanhoDoTexto: 140 },
      }),
      componente('equipe', { formato: 'retrato', itens: itensDaEquipe(midias) }),
    ]),
    secao('Avaliações', 'gunzel-avaliacoes', [
      componente('titulo', {
        titulo: 'O que dizem.',
        estilo: { tamanhoDoTexto: 140 },
      }),
      componente('texto', {
        texto: 'Ainda sem avaliações. As avaliações publicadas aparecem aqui. Só quem teve o atendimento confirmado pelo barbeiro pode avaliar.',
      }),
    ]),
    secao('Fidelidade', 'gunzel-carteira', [
      componente('titulo', {
        titulo: 'Sua carteira.',
        estilo: { tamanhoDoTexto: 140 },
      }),
      componente('texto', {
        texto: 'Veja quantos cortes você já fez. A cada 10 atendimentos confirmados pelo barbeiro, você ganha 1 corte grátis. O cartão vale enquanto você voltar ao menos a cada 180 dias.',
      }),
    ]),
    ...secoesDeMidiaDaGunzel(midias),
    secao('Conexão', 'gunzel-conexao', [
      componente('titulo', {
        titulo: 'Fale com a Gunzel.',
        estilo: { tamanhoDoTexto: 140 },
      }),
      componente('link', {
        titulo: 'Seguir no Instagram',
        texto: '@gunzelbarber',
        link: INSTAGRAM,
      }),
      componente('link', {
        titulo: 'WhatsApp',
        texto: '(51) 99204-4739',
        link: `https://wa.me/${WHATSAPP}`,
      }),
      componente('qr', {
        titulo: 'Site',
        texto: 'Agende pelo celular',
        link: 'https://prumo.app/gunzel',
      }),
      componente('qr', {
        titulo: 'WhatsApp',
        texto: 'Chame direto',
        link: `https://wa.me/${WHATSAPP}`,
      }),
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
      componente('cta-fixo', {
        titulo: 'Agendar horário',
        texto: '',
        link: '#gunzel-agenda',
      }),
    ]),
    secao('Local', 'gunzel-local', [
      componente('titulo', { 
        titulo: 'Venha nos visitar.',
        estilo: { tamanhoDoTexto: 140, alinhamento: 'centro' }
      }),
      componente('mapa', { 
        titulo: 'Como chegar', 
        texto: ENDERECO, 
        subtitulo: 'Horário de funcionamento a confirmar com a barbearia',
        estilo: { altura: 400 }
      }),
      componente('lista', { 
        titulo: 'Comodidades', 
        itens: ['Wi-fi', 'Estacionamento', 'Acessibilidade', 'Atende crianças'],
        formato: 'grade'
      }),
      componente('lista', { 
        titulo: 'Formas de pagamento', 
        itens: ['Dinheiro', 'Cartão de Crédito', 'Cartão de Débito'],
        formato: 'grade'
      }),
      componente('contato', { 
        titulo: 'Fale com a Gunzel', 
        texto: '(51) 99204-4739', 
        link: `https://wa.me/${WHATSAPP}` 
      }),
      componente('link', { 
        titulo: 'Instagram da barbearia', 
        link: INSTAGRAM 
      }),
    ]),
  ]
  return {
    ...base,
    nome: 'Gunzel Barber',
    paginas: [{ id: idNovo('pagina'), titulo: 'Início', slug: '/', secoes }],
    aparencia,
    // Anúncio de entrada: vídeo em tela cheia, uma vez por visita, com botão Pular.
    anuncio: {
      ativo: true,
      midia: '', // Vídeo de abertura do Gunzel (a ser preenchido com mídia da biblioteca ou URL)
      titulo: 'Gunzel Barber',
      texto: 'Bem-vindo à Gunzel Barber',
      duracaoSegundos: 8,
      fechamento: 'ambos',
      frequencia: 'sessao',
      momento: 'entrada',
    },
    logo: '',
    whatsapp: WHATSAPP,
    rodape: {
      esquerda: '© 2026 Gunzel Barber',
      direita: 'Site e agenda por Prumo',
      aviso: 'Política de privacidade · Termos de uso · Avisos por WhatsApp',
    },
  }
}
