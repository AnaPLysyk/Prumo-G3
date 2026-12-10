import { aparenciaInicial, criarComponente, idNovo, type ComponenteDoSite, type SecaoDoSite, type TipoDeComponente, type WebsiteDocument } from '../documento-do-site/modelo-site'
import { MALHA_G3, MALHA_G3_LARGURA } from './modelo-g3-malha'
import { CAPTURA_CARDAPIO, CAPTURA_PRUMO_G3, CAPTURA_PRUMO_QA, LOGOTIPO_G3 } from './modelo-g3-imagens'

// Modelo pronto "G3 Institucional": o mesmo site do protótipo aprovado, montado só com recursos do editor
// (Marca animada, fragmentos metálicos, fundos por seção). Qualquer conta pode escolhê-lo e editar tudo.

function componente(tipo: TipoDeComponente, dados: Partial<ComponenteDoSite>): ComponenteDoSite {
  return { ...criarComponente(tipo), exemplo: false, ...dados }
}

// Um campo de fragmentos por seção escura, como no protótipo (cada cena tem o seu).
const FRAGMENTOS_G3 = { ativo: true, cor: '#617d80', quantidade: 55, tamanhoMaximo: 20, intensidadeMetalica: 70, velocidade: 20, comportamento: 'repulsao' as const, forca: 75, raio: 140, protegerConteudo: true }

// Seções com identificador fixo: os botões do modelo ("Conheça o Prumo") levam a elas.
function secao(id: string, titulo: string, componentes: ComponenteDoSite[], estilo?: SecaoDoSite['estilo'], noMenu = true): SecaoDoSite {
  return { id, titulo, visivel: true, noMenu, componentes, estilo }
}

const PAINEL_ESCURO = { corDeFundo: '#0c2023', corDoTexto: '#c5d4d4', corDosTitulos: '#ffffff' }
const PAINEL_CARDAPIO = { corDeFundo: '#2b0720', corDoTexto: '#e9d3c4', corDosTitulos: '#f6e3d2' }
const PAINEL_CLARO = { corDeFundo: '#e8f2f1', corDoTexto: '#345254', corDosTitulos: '#0f2527', corDeDestaque: '#005862' }

export function criarSiteG3Institucional(): WebsiteDocument {
  const aparencia = {
    ...aparenciaInicial('institucional', 'empresa'),
    tipoDeFundo: 'solido' as const,
    corDeFundo: '#050a0b',
    barraInferior: 'G3 / Desenvolvimento de software', inicioDoDegrade: '#153437',
    fimDoDegrade: '#050a0b',
    corDoTexto: '#b6c9c7',
    corDosTitulos: '#e8f2f1',
    corDeDestaque: '#b2d8d6',
    corDoBotao: '#005862',
    corDoLink: '#e8f2f1',
    corDaBorda: '#2a4448',
    corDoCard: '#0b2224',
    // Arial (Helvetica nos outros sistemas), como o protótipo.
    fonte: 'helvetica',
    fonteDosTitulos: 'helvetica',
    composicao: 'minimalista' as const,
    varianteDoCabecalho: 'transparente' as const,
    pesoDosTitulos: 500,
    espacoEntreLetras: -4,
    alturaDaLinha: 150,
    // Tela cheia: os fundos vão até as bordas e só o conteúdo respeita a largura (1720 px, como no protótipo).
    larguraDaPagina: 'total' as const,
    larguraMaxima: 1720,
    espacamento: 0,
    raioDaBorda: 0,
    sombra: 'nenhuma' as const,
    contornos: 'nenhum' as const,
    estruturaDoSite: 'institucional-em-colunas' as const,
  }
  return {
    versao: 1,
    nome: 'Engenharia de software',
    logo: LOGOTIPO_G3,
    tipo: 'institucional',
    segmento: 'empresa',
    paginas: [{
      id: idNovo('pagina'),
      titulo: 'Início',
      slug: '/',
      secoes: [
        secao('g3-abertura', 'G3 / Engenharia de software', [
          componente('marca-animada', { titulo: 'G3, marca em titânio verde-petróleo', midia: LOGOTIPO_G3, marca: { malha: MALHA_G3, malhaLargura: MALHA_G3_LARGURA, controlesFora: true, abertura: false, ruptura: false, rupturaNaRolagem: true } }),
          componente('titulo', { titulo: 'Desenvolvemos\nsoftware.', estilo: { tamanhoDoTexto: 100 } }),
          componente('texto', { titulo: '', texto: 'Produtos próprios para qualidade de software, automação de testes e criação de sites.' }),
          componente('link', { titulo: 'Conheça o Prumo ↘', link: '#g3-produtos' }),
        ], { apresentacao: 'abertura-com-marca', rotuloSuperior: 'G3 / Engenharia de software', barraInferior: 'G3 / Desenvolvimento de software', alturaDaSecao: 'tela', alinhamentoVertical: 'base', disposicao: 'duas-colunas', tipoDeFundo: 'degrade-radial', inicioDoDegrade: '#153437', fimDoDegrade: '#050a0b', fragmentos: { ...FRAGMENTOS_G3, quantidade: 112, orbita: 40, tamanhoMinimo: 2.4, tamanhoMaximo: 22.4, transparencia: 14 } }, false),
        secao('g3-empresa', 'Empresa', [
          componente('titulo', { titulo: 'Uma empresa de tecnologia. Dois produtos em evolução.', estilo: { tamanhoDoTexto: 85 } }),
          componente('texto', { titulo: '', texto: 'A G3 desenvolve o Prumo QA e o Prumo G3: ferramentas para testar, automatizar e criar na web.' }),
        ], { rotuloNumerado: '01 / A EMPRESA', alturaMinima: 502, alturaMinimaNoCelular: 398, disposicao: 'rotulo-e-conteudo', tipoDeFundo: 'degrade-radial', inicioDoDegrade: '#d5e7e4', fimDoDegrade: '#e8f2f1', corDoTexto: '#345254', corDosTitulos: '#0f2527', corDeDestaque: '#005862' }),
        secao('g3-produtos', 'Produtos', [
          componente('titulo', { titulo: 'Conheça o Prumo.', estilo: { tamanhoDoTexto: 100 } }),
          componente('texto', { titulo: '', texto: 'Duas soluções, desenvolvidas pela G3, e um exemplo do que se cria com elas.' }),
          componente('produto', {
            titulo: 'Prumo QA',
            texto: 'Organize testes, automatize rotinas e investigue falhas com o apoio de agentes de IA.',
            preco: '01 / QUALIDADE DE SOFTWARE',
            subtitulo: 'Tela de entrada do Prumo QA',
            midia: CAPTURA_PRUMO_QA,
            alt: 'Tela de login do Prumo QA',
            itens: ['Testes', 'Automação', 'Agentes', 'Métricas'],
            estilo: PAINEL_ESCURO,
          }),
          componente('produto', {
            titulo: 'Prumo G3',
            texto: 'Crie, personalize e publique sites com um editor visual, sem escrever código.',
            preco: '02 / CRIAÇÃO DIGITAL',
            subtitulo: 'Tela de entrada do Prumo G3',
            midia: CAPTURA_PRUMO_G3,
            alt: 'Tela de login do Prumo G3',
            itens: ['Modelos', 'Edição visual', 'Aparência', 'Publicação'],
            estilo: PAINEL_CLARO,
          }),
          componente('produto', {
            titulo: 'Cardápio Açaí da Thaís',
            texto: 'Site de pedidos criado no Prumo G3: cardápio, montagem do copo e pedido pelo WhatsApp.',
            preco: '03 / EXEMPLO CRIADO NO PRUMO G3',
            subtitulo: 'Tela inicial do cardápio',
            midia: CAPTURA_CARDAPIO,
            alt: 'Tela inicial do cardápio Açaí da Thaís',
            itens: ['Cardápio', 'Pedido', 'WhatsApp'],
            estilo: PAINEL_CARDAPIO,
          }),
        ], { apresentacao: 'vitrine-de-paineis', rotuloNumerado: '02 / PRODUTOS', alturaMinima: 1577, alturaMinimaNoCelular: 2050, disposicao: 'vitrine', tipoDeFundo: 'solido', corDeFundo: '#071313', fragmentos: FRAGMENTOS_G3 }),
        secao('g3-tecnologia', 'Tecnologia', [
          componente('titulo', { titulo: 'Design, código e qualidade.', estilo: { tamanhoDoTexto: 100 } }),
          componente('texto', { titulo: '', texto: 'Desenvolvemos produtos que combinam experiência de uso, engenharia e testes de software.' }),
          componente('lista', { titulo: '', itens: ['Design de produto', 'Desenvolvimento', 'Testes e qualidade', 'Automação'] }),
        ], { apresentacao: 'titulo-e-lista-numerada', rotuloNumerado: '03 / TECNOLOGIA', alturaMinima: 564, alturaMinimaNoCelular: 555, disposicao: 'duas-colunas', tipoDeFundo: 'degrade-radial', inicioDoDegrade: '#116b72', fimDoDegrade: '#00444c', corDoTexto: '#e8f2f1', corDosTitulos: '#ffffff', corDeDestaque: '#b2d8d6' }),
        secao('g3-fechamento', 'Conheça a G3 ↗', [
          componente('titulo', { titulo: 'Engenharia de software.', estilo: { tamanhoDoTexto: 100 } }),
          componente('texto', { titulo: '', texto: 'Prumo QA e Prumo G3 são produtos da G3. Este site apresenta nossa proposta de identidade digital.' }),
          componente('link', { titulo: 'Voltar ao início ↑', link: '#g3-abertura' }),
        ], { apresentacao: 'fechamento-em-faixa', rotuloNumerado: '04 / G3', alturaMinima: 423, alturaMinimaNoCelular: 406, faixaEsquerda: 'G3 © 2026', faixaDireita: 'Estudo de identidade digital', fragmentos: FRAGMENTOS_G3 }),
      ],
    }],
    aparencia,
  }
}
