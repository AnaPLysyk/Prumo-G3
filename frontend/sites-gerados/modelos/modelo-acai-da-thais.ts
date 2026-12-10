import { aparenciaInicial, criarComponente, idNovo, type ComponenteDoSite, type TipoDeComponente, type WebsiteDocument } from '../documento-do-site/modelo-site'
import { configDoFluxoPadrao } from '../componentes/efeitos-visuais/movimento-continuo-do-site'
import { configDoWhatsappPadrao, type CategoriaDoCardapio, type ComplementoDoCardapio, type ProdutoDoCardapio } from '../componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import { ACAI_300, ACAI_500, ACAI_600, ACAI_LIMITES, ACAI_LIMITES_INICIO, ACAI_ICONE, ACAI_MAO_E_COPO, ACAI_TEXTURA_LIQUIDO, SORVETE_300, SORVETE_500, SORVETE_600 } from './modelo-acai-imagens'

// Site demonstrativo "Açaí da Thaís", montado só com componentes do editor: cascata contínua, cardápio com pedido
// e (depois que a loja informar o número) WhatsApp. Preços e fotos são ilustrativos e editáveis no painel.
// O número de WhatsApp só entra se for informado (campo opcional `whatsapp`); nunca é inventado.

function componente(tipo: TipoDeComponente, dados: Partial<ComponenteDoSite>): ComponenteDoSite {
  return { ...criarComponente(tipo), exemplo: false, ...dados }
}

// O que muda de um açaí para outro: nome, frases e cardápio. O resto (visual, cascata, pedido) é o mesmo modelo.
export interface DadosDoAcai {
  nome: string
  texto: string
  botao: string
  avisoDoCardapio: string
  categorias: CategoriaDoCardapio[]
  produtos: ProdutoDoCardapio[]
  complementos: ComplementoDoCardapio[]
  solicitarEndereco?: boolean
  perguntarEntrega?: boolean
  // Só dígitos, com 55 e DDD. Sem ele o site não tem botão de WhatsApp.
  whatsapp?: string
}

const produtoDeExemplo = (id: string, categoriaId: string, nome: string, tamanho: string, precoCentavos: number, imagem: string): ProdutoDoCardapio =>
  ({ id, categoriaId, nome, descricao: '', tamanho, precoCentavos, imagem, disponivel: true, visivel: true, quantidadeMaxima: 99 })
const complementoDeExemplo = (id: string, nome: string, precoCentavos: number): ComplementoDoCardapio => ({ id, nome, precoCentavos, disponivel: true })

// Dados demonstrativos (fictícios): o que qualquer conta recebe ao escolher o modelo.
export const DADOS_DEMONSTRATIVOS_DO_ACAI: DadosDoAcai = {
  nome: 'Açaí da Thaís',
  texto: 'Açaí cremoso, do seu jeito.',
  botao: 'Ver cardápio ↘',
  avisoDoCardapio: 'Escolha seus complementos no pedido, logo abaixo.',
  categorias: [{ id: 'cat-acai', nome: 'Açaí' }, { id: 'cat-sorvete', nome: 'Sorvetes' }],
  produtos: [
    produtoDeExemplo('acai-300', 'cat-acai', 'Açaí', '300 ml', 1200, ACAI_300),
    produtoDeExemplo('acai-500', 'cat-acai', 'Açaí', '500 ml', 1600, ACAI_500),
    produtoDeExemplo('acai-600', 'cat-acai', 'Açaí', '600 ml', 1900, ACAI_600),
    produtoDeExemplo('sorvete-300', 'cat-sorvete', 'Sorvete', '300 ml', 1000, SORVETE_300),
    produtoDeExemplo('sorvete-500', 'cat-sorvete', 'Sorvete', '500 ml', 1400, SORVETE_500),
    produtoDeExemplo('sorvete-600', 'cat-sorvete', 'Sorvete', '600 ml', 1700, SORVETE_600),
  ],
  complementos: [
    complementoDeExemplo('leite-condensado', 'Leite condensado', 200),
    complementoDeExemplo('leite-po', 'Leite em pó', 200),
    complementoDeExemplo('pacoca', 'Paçoca', 200),
    complementoDeExemplo('granola', 'Granola', 200),
    complementoDeExemplo('banana', 'Banana', 200),
    complementoDeExemplo('morango', 'Morango', 300),
    complementoDeExemplo('nutella', 'Nutella', 400),
  ],
}

export function criarSiteAcaiDaThais(dados: DadosDoAcai = DADOS_DEMONSTRATIVOS_DO_ACAI): WebsiteDocument {
  const aparencia = {
    ...aparenciaInicial('cardapio', 'acai'),
    tipoDeFundo: 'solido' as const,
    corDeFundo: '#2b071d',
    corDoTexto: '#ead5dc',
    corDosTitulos: '#f7e9d8',
    corDeDestaque: '#f0cdb2',
    corDoBotao: '#321025',
    corDoLink: '#f0cdb2',
    corDaBorda: '#80506b',
    corDoCard: '#3c1028',
    fonte: 'moderna',
    fonteDosTitulos: 'serif',
    titulosEmItalico: true,
    composicao: 'minimalista' as const,
    varianteDoCabecalho: 'transparente' as const,
    varianteDoRodape: 'navegacao' as const,
    estiloDosBotoes: 'pilula' as const,
    larguraDaPagina: 'total' as const,
    larguraMaxima: 1180,
    espacamento: 0,
    raioDaBorda: 15,
    sombra: 'nenhuma' as const,
    contornos: 'nenhum' as const,
    fundoUniforme: true,
    pesoDosTitulos: 400,
    espacoEntreLetras: -4,
    estruturaDoSite: 'loja-de-cardapio' as const,
  }

  return {
    versao: 1,
    nome: dados.nome,
    icone: ACAI_ICONE,
    tipo: 'cardapio',
    segmento: 'acai',
    paginas: [{
      id: idNovo('pagina'),
      titulo: 'Início',
      slug: '/',
      inicial: true,
      secoes: [
        {
          // Identificador estável do modelo: permite reproduzir o protótipo sem afetar os demais sites.
          id: 'acai-da-thais-inicio',
          titulo: 'Início',
          visivel: true,
          noRodape: false,
          sobretitulo: dados.nome,
          chamadaDeRolagem: { texto: 'Deslize para escolher', link: '#cardapio' },
          estilo: { apresentacao: 'abertura-de-loja', alturaDaSecao: 'tela', alinhamentoVertical: 'centro', disposicao: 'a-direita' },
          componentes: [
            componente('titulo', { id: 'acai-da-thais-titulo', titulo: 'Chuva de sabor\nem cada copo.', estilo: { alinhamento: 'esquerda', destacarUltimaLinha: true } }),
            componente('texto', { texto: dados.texto }),
            componente('botao', { titulo: dados.botao, link: '#cardapio', estilo: { corDoBotao: '#f0cdb2' } }),
            componente('fluxo', {
              titulo: '',
              midia: ACAI_MAO_E_COPO,
              fluxo: { ...configDoFluxoPadrao('cascata'), texturaLiquido: ACAI_TEXTURA_LIQUIDO, limites: ACAI_LIMITES, limitesInicio: ACAI_LIMITES_INICIO, corte: 330 },
            }),
          ],
        },
        {
          id: 'cardapio',
          titulo: 'Cardápio',
          visivel: true,
          componentes: [
            componente('cardapio', {
              titulo: 'Cardápio.',
              subtitulo: 'Escolha seu tamanho e personalize seu copo.',
              texto: dados.avisoDoCardapio,
              cardapio: { categorias: dados.categorias, produtos: dados.produtos, complementos: dados.complementos },
            }),
            ...(dados.whatsapp ? [componente('whatsapp', { titulo: '', whatsapp: { ...configDoWhatsappPadrao(dados.whatsapp), solicitarEndereco: dados.solicitarEndereco ?? false, perguntarEntrega: dados.perguntarEntrega ?? false } })] : []),
          ],
        },
      ],
    }],
    aparencia,
  }
}
