import { aplicarEstiloInicial, criarSite, estilosDoTipo, type WebsiteDocument } from './modelo-site'

// Ideias de layout: depois de escolher o tipo de negócio, a pessoa vê formas diferentes de organizar o site,
// escolhe quais seções quer e cada seção diz que área da administração (Desempenho) ela passa a alimentar.
// Nada aqui é um site pronto de outra pessoa: o conteúdo continua sendo o texto-base do segmento, para ser trocado.

export interface IdeiaDeLayout {
  chave: string
  rotulo: string
  descricao: string
  // Chave do estilo de blocos (cabeçalho, destaque, cartões); as cores continuam as do segmento.
  estilo: string
  // Seções do modelo do segmento, na ordem em que entram. A primeira é obrigatória.
  secoes: ReadonlyArray<string>
}

// Área do Desempenho (painel do dono) que cada seção alimenta.
export const AREA_DO_DESEMPENHO: Readonly<Record<string, string>> = {
  'Apresentação': 'Visão geral',
  'Serviços e valores': 'Agenda',
  'Profissionais': 'Profissionais',
  'Galeria': 'Editor de componentes',
  'Horários de atendimento': 'Agenda',
  'Agendamento': 'Agenda e WhatsApp',
  'Localização e contato': 'Link compartilhado',
}

const IDEIAS: Readonly<Record<string, ReadonlyArray<IdeiaDeLayout>>> = {
  'servicos/barbearia': [
    {
      chave: 'classico',
      rotulo: 'Clássico completo',
      descricao: 'Todas as seções, destaque em tela cheia e cartões de borda.',
      estilo: 'tecnico',
      secoes: ['Apresentação', 'Serviços e valores', 'Profissionais', 'Galeria', 'Horários de atendimento', 'Agendamento', 'Localização e contato'],
    },
    {
      chave: 'agenda-em-destaque',
      rotulo: 'Agenda em destaque',
      descricao: 'O horário vem logo depois da apresentação: pensado para quem quer marcar rápido.',
      estilo: 'confianca',
      secoes: ['Apresentação', 'Agendamento', 'Serviços e valores', 'Profissionais', 'Horários de atendimento', 'Localização e contato'],
    },
    {
      chave: 'vitrine-de-cortes',
      rotulo: 'Vitrine de cortes',
      descricao: 'Galeria e equipe em primeiro plano, para mostrar o trabalho antes do preço.',
      estilo: 'bem-estar',
      secoes: ['Apresentação', 'Galeria', 'Profissionais', 'Serviços e valores', 'Agendamento', 'Localização e contato'],
    },
    {
      chave: 'direto-ao-ponto',
      rotulo: 'Direto ao ponto',
      descricao: 'Só o essencial: serviços, agendamento e como chegar.',
      estilo: 'tecnico',
      secoes: ['Apresentação', 'Serviços e valores', 'Agendamento', 'Localização e contato'],
    },
  ],
}

export function ideiasDeLayout(tipo: string, segmento: string): ReadonlyArray<IdeiaDeLayout> {
  return IDEIAS[`${tipo}/${segmento}`] ?? []
}

// Monta o site da ideia com as seções marcadas (a primeira é sempre mantida). Aparência: cores do segmento
// e variações de bloco do estilo da ideia.
export function criarSiteDaIdeia(
  tipo: 'servicos',
  segmento: string,
  nome: string,
  ideia: IdeiaDeLayout,
  escolhidas: ReadonlyArray<string> = ideia.secoes,
): WebsiteDocument {
  const base = criarSite(tipo, segmento, nome)
  const doModelo = base.paginas[0].secoes
  const queridas = new Set([ideia.secoes[0], ...escolhidas])
  const secoes = ideia.secoes
    .filter((titulo) => queridas.has(titulo))
    .map((titulo) => doModelo.find((secao) => secao.titulo === titulo))
    .filter((secao): secao is NonNullable<typeof secao> => Boolean(secao))
  const estilo = estilosDoTipo(tipo).find((item) => item.chave === ideia.estilo)
  return {
    ...base,
    paginas: [{ ...base.paginas[0], secoes }],
    aparencia: estilo ? aplicarEstiloInicial(base.aparencia, estilo, false) : base.aparencia,
  }
}
