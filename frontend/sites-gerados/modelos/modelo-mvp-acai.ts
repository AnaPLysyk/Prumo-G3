import type { ComplementoDoCardapio, ProdutoDoCardapio } from '../componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import { criarSiteAcaiDaThais, type DadosDoAcai } from './modelo-acai-da-thais'
import { ACAI_300, ACAI_500, ACAI_600, COMBO_CASAL, COMBO_FAMILIA_01, COMBO_SUPER_01, COMBO_SUPER_02, SORVETE_300, SORVETE_500 } from './modelo-acai-imagens'

// Cardápio real da MVP Açaí (CARDÁPIO MVP.pdf): nomes, tamanhos, preços, complementos e frases iguais aos do PDF.
// Única frase que não vem do PDF: o título da abertura ("Chuva de sabor em cada copo."), da campanha aprovada.
// As fotos são as do cardápio da loja (CARDÁPIO MVP.pdf); o WhatsApp comercial pode ser alterado no editor.

const copo = (id: string, categoriaId: string, nome: string, tamanho: string, descricao: string, precoCentavos: number, imagem: string, extras: Partial<ProdutoDoCardapio> = {}): ProdutoDoCardapio =>
  ({ id, categoriaId, nome, tamanho, descricao, precoCentavos, imagem, disponivel: true, visivel: true, quantidadeMaxima: 99, ...extras })

const incluso = (id: string, nome: string, grupo: string): ComplementoDoCardapio => ({ id, nome, grupo, precoCentavos: 0, disponivel: true })
const premium = (id: string, nome: string, precoCentavos: number): ComplementoDoCardapio => ({ id, nome, grupo: 'Premium', precoCentavos, disponivel: true })

export const DADOS_DA_MVP_ACAI: DadosDoAcai = {
  nome: 'MVP Açaí',
  texto: 'Você merece o melhor. Entrega grátis.',
  botao: 'Peça Já ↘',
  avisoDoCardapio: 'Entrega grátis. Escolha seus complementos no pedido, logo abaixo.',
  // WhatsApp comercial da loja: +55 51 98936-8842.
  whatsapp: '555194053059',
  solicitarEndereco: true,
  perguntarEntrega: true,
  categorias: [{ id: 'cat-acai', nome: 'Açaí' }, { id: 'cat-sorvetes', nome: 'Sorvetes' }, { id: 'cat-combos', nome: 'Combos' }],
  produtos: [
    copo('acai-330', 'cat-acai', 'Pequeno', '330 ml', '2 complementos', 1700, ACAI_300, { complementosInclusos: 2 }),
    copo('acai-550', 'cat-acai', 'Médio', '550 ml', '3 complementos', 2200, ACAI_500, { complementosInclusos: 3 }),
    copo('acai-700', 'cat-acai', 'Grande', '700 ml', '4 complementos', 2800, ACAI_600, { complementosInclusos: 4 }),
    // Copo de 500 ml: existe só dentro do Combo Super 02 (não aparece no cardápio). O PDF não informa quantos
    // complementos ele inclui; usei 3, como o de 550 ml.
    copo('acai-500', 'cat-acai', 'Copo', '500 ml', '3 complementos', 0, ACAI_500, { complementosInclusos: 3, visivel: false }),
    copo('sorvete-330', 'cat-sorvetes', 'Sorvete', 'Pequeno · 330 ml', 'Napolitano, morango, chocolate ou abacate. Acompanha 1 calda.', 1500, SORVETE_300, { semComplementos: true }),
    copo('sorvete-550', 'cat-sorvetes', 'Sorvete', 'Médio · 550 ml', 'Napolitano, morango, chocolate ou abacate. Acompanha 1 calda.', 2000, SORVETE_500, { semComplementos: true }),
    copo('combo-super-01', 'cat-combos', 'Combo', 'Super 01', '01 Açaí de 550 ml e 01 de 330 ml', 3500, COMBO_SUPER_01, { precoOriginalCentavos: 3900, coposDoCombo: ['acai-550', 'acai-330'] }),
    copo('combo-casal', 'cat-combos', 'Combo', 'Casal', '02 Açaís de 550 ml · 15% OFF', 4000, COMBO_CASAL, { precoOriginalCentavos: 4400, coposDoCombo: ['acai-550', 'acai-550'] }),
    copo('combo-familia-01', 'cat-combos', 'Combo', 'Família 01', '02 Açaís de 550 ml e 01 de 330 ml', 5499, COMBO_FAMILIA_01, { precoOriginalCentavos: 6100, coposDoCombo: ['acai-550', 'acai-550', 'acai-330'] }),
    copo('combo-super-02', 'cat-combos', 'Combo', 'Super 02', '01 Açaí de 700 ml e 01 de 500 ml', 4700, COMBO_SUPER_02, { precoOriginalCentavos: 5000, coposDoCombo: ['acai-700', 'acai-500'] }),
  ],
  complementos: [
    incluso('banana', 'Banana', 'Frutas'),
    incluso('morango', 'Morango', 'Frutas'),
    incluso('abacaxi', 'Abacaxi', 'Frutas'),
    incluso('pacoca', 'Paçoca', 'Acompanhamentos'),
    incluso('leite-po', 'Leite em pó', 'Acompanhamentos'),
    incluso('chocoball', 'Chocoball', 'Acompanhamentos'),
    incluso('mm', 'M&M', 'Acompanhamentos'),
    incluso('granola', 'Granola', 'Acompanhamentos'),
    incluso('leite-condensado', 'Leite condensado', 'Acompanhamentos'),
    incluso('amendoim', 'Amendoim', 'Acompanhamentos'),
    premium('nutella', 'Nutella Original®', 890),
    premium('bis-preto', 'Bis Preto ®', 590),
    premium('creme-leitinho', 'Creme Leitinho®', 490),
    premium('creme-avela', 'Creme Avelã®', 490),
  ],
}

export const criarSiteMvpAcai = (whatsapp = DADOS_DA_MVP_ACAI.whatsapp) => criarSiteAcaiDaThais({ ...DADOS_DA_MVP_ACAI, whatsapp })
