import {normalizarPassarela} from '../../../compartilhado/recursos-3d/passarela-3d'
import { criarComponente, idNovo, type ComponenteDoSite, type SecaoDoSite, type EstiloDoSite, type TipoDeComponente, type TipoDeSite, type FormatoDeLista } from '../../../sites-gerados/documento-do-site/modelo-site'

// Catálogo declarativo: para acrescentar um elemento novo basta descrevê-lo aqui
// (categoria, nome e campos). O painel de propriedades monta o formulário sozinho.

export const ROTULO_COMPONENTE: Record<TipoDeComponente, string> = {
  titulo: 'Título', texto: 'Texto', imagem: 'Imagem', gif: 'GIF', video: 'Vídeo', botao: 'Botão',
  link: 'Link', icone: 'Ícone', forma: 'Forma', cartao: 'Card', container: 'Container',
  colunas: 'Colunas', grade: 'Grade', galeria: 'Galeria', carrossel: 'Carrossel', tabela: 'Tabela',
  grafico: 'Gráfico', lista: 'Lista', divisor: 'Divisor', formulario: 'Formulário', produto: 'Produto',
  preco: 'Preço', catalogo: 'Catálogo', projeto: 'Projeto', experiencia: 'Experiência',
  'linha-do-tempo': 'Linha do tempo', contato: 'Contato',
  depoimento: 'Depoimento', equipe: 'Equipe', mapa: 'Mapa e horários', 'cta-fixo': 'CTA fixo',
  planos: 'Planos e preços', faq: 'Perguntas (FAQ)', indicadores: 'Indicadores', 'marca-animada': 'Marca animada',
  cardapio: 'Cardápio com pedido', whatsapp: 'WhatsApp', fluxo: 'Movimento contínuo', missoes: 'Missões e conquistas', 'cena-3d':'Cena 3D', incorporar: 'Protótipo incorporado', qr: 'QR Code',
}

export const SIMBOLO_COMPONENTE: Record<TipoDeComponente, string> = {
  titulo: 'T', texto: '¶', imagem: '▣', gif: '◍', video: '▶', botao: '▭', link: '↗', icone: '★',
  forma: '◆', cartao: '▢', container: '□', colunas: '▥', grade: '▦', galeria: '▤', carrossel: '◫',
  tabela: '▩', grafico: '▂', lista: '☰', divisor: '―', formulario: '✎', produto: '◈', preco: '$',
  catalogo: '❖', projeto: '◪', experiencia: '◩', 'linha-do-tempo': '⋮', contato: '✉',
  depoimento: '❝', equipe: '☻', mapa: '⌖', 'cta-fixo': '⬒', planos: '≣', faq: '?', indicadores: '#', 'marca-animada': '◈',
  cardapio: '☷', whatsapp: '✆', fluxo: '≋', missoes: '◎', 'cena-3d':'⬡', incorporar: '⧉', qr: '⊞',
}

export const CATEGORIAS_DE_COMPONENTES: ReadonlyArray<{ rotulo: string; tipos: TipoDeComponente[] }> = [
  { rotulo: 'Básicos', tipos: ['titulo', 'texto', 'botao', 'link', 'icone', 'forma', 'divisor', 'lista'] },
  { rotulo: 'Mídia', tipos: ['imagem', 'gif', 'video', 'galeria', 'carrossel', 'marca-animada', 'fluxo', 'incorporar'] },
  { rotulo: 'Estrutura', tipos: ['cartao', 'container', 'colunas', 'grade'] },
  { rotulo: 'Informações', tipos: ['tabela', 'grafico', 'linha-do-tempo'] },
  { rotulo: 'Comercial', tipos: ['cardapio', 'produto', 'catalogo', 'preco', 'planos', 'cta-fixo'] },
  { rotulo: 'Confiança', tipos: ['depoimento', 'equipe', 'indicadores', 'faq'] },
  { rotulo: 'Profissional', tipos: ['projeto', 'experiencia'] },
  { rotulo: 'Gamificação', tipos: ['missoes'] },
  { rotulo: 'Estúdio 3D', tipos: ['cena-3d'] },
  { rotulo: 'Contato', tipos: ['whatsapp', 'formulario', 'contato', 'mapa', 'qr'] },
]

export interface CampoDoComponente {
  chave: 'titulo' | 'texto' | 'link' | 'midia' | 'preco' | 'itens' | 'subtitulo' | 'nota'
  rotulo: string
  forma: 'linha' | 'texto' | 'url' | 'imagem' | 'imagens' | 'itens' | 'nota' | 'video'
  dica?: string
}

const titulo = (rotulo: string): CampoDoComponente => ({ chave: 'titulo', rotulo, forma: 'linha' })
const texto = (rotulo: string): CampoDoComponente => ({ chave: 'texto', rotulo, forma: 'texto' })
const link = (rotulo: string, dica = 'https://...'): CampoDoComponente => ({ chave: 'link', rotulo, forma: 'url', dica })
const preco = (rotulo = 'Preço'): CampoDoComponente => ({ chave: 'preco', rotulo, forma: 'linha' })
const imagem = (rotulo = 'Imagem'): CampoDoComponente => ({ chave: 'midia', rotulo, forma: 'imagem' })
const itens = (rotulo: string, dica?: string): CampoDoComponente => ({ chave: 'itens', rotulo, forma: 'itens', dica })

export function camposDoComponente(tipo: TipoDeComponente, tipoDeSite: TipoDeSite): CampoDoComponente[] {
  const comida = tipoDeSite === 'cardapio'
  switch (tipo) {
    case 'titulo': return [titulo('Texto do título')]
    case 'texto': return [texto('Texto')]
    case 'imagem': case 'gif': return [imagem(tipo === 'gif' ? 'GIF' : 'Imagem'), titulo('Legenda')]
    case 'video': return [{ chave: 'midia', rotulo: 'Vídeo (.mp4 ou .webm)', forma: 'video', dica: 'https://...' }, titulo('Legenda')]
    case 'botao': return [titulo('Texto do botão'), link('Para onde o botão leva')]
    case 'link': return [titulo('Texto do link'), link('Endereço')]
    case 'icone': case 'forma': return [titulo('Símbolo (ex.: ★ ● ✿)'), texto('Legenda')]
    case 'cartao': case 'container': return [titulo('Título'), texto('Texto'), { chave: 'subtitulo', rotulo: 'Rótulo pequeno acima do título', forma: 'linha' }, imagem('Imagem (opcional)')]
    case 'colunas': case 'grade': return [titulo('Título'), itens('Itens', 'Um por linha')]
    case 'galeria': case 'carrossel': return [titulo('Título'), { chave: 'itens', rotulo: 'Imagens', forma: 'imagens' }]
    case 'tabela': return [titulo('Título'), itens('Linhas', 'Separe as colunas com |  Ex.: Pequeno | 300 ml | R$ 14')]
    case 'grafico': return [titulo('Título'), itens('Valores', 'Nome | valor de 0 a 100')]
    case 'lista': return [titulo('Título'), itens('Itens', 'Um por linha')]
    case 'marca-animada': return [imagem('Logotipo (PNG ou WebP com fundo transparente)'), titulo('Nome da marca (texto alternativo)')]
    case 'cardapio': return [titulo('Título do cardápio')]
    case 'divisor': case 'whatsapp': return []
    // Imagem principal da cascata ou mídia animada que acompanha o site; os ajustes ficam no painel próprio.
    case 'fluxo': return [imagem('Imagem, GIF ou foto de abertura')]
    case 'formulario': return [titulo('Título'), itens('Campos', 'Um por linha. Ex.: Nome, E-mail, Mensagem'), link('E-mail que recebe as mensagens', 'mailto:contato@exemplo.com'), texto('Texto do botão de envio')]
    case 'produto': return [titulo(comida ? 'Nome do prato ou produto' : 'Nome do produto'), texto(comida ? 'Descrição e ingredientes' : 'Descrição'), imagem('Foto'), { chave: 'subtitulo', rotulo: 'Legenda da imagem', forma: 'linha', dica: 'Ex.: Interface do produto · captura de demonstração' }, preco(), itens(comida ? 'Tamanhos, sabores ou adicionais' : 'Características', 'Um por linha'), link('Link de compra ou pedido')]
    case 'preco': return [titulo('Nome do plano ou item'), preco('Valor'), texto('Condições')]
    case 'catalogo': return [titulo(comida ? 'Categoria do cardápio' : 'Título do catálogo'), itens(comida ? 'Itens' : 'Produtos', comida ? 'Nome | preço | ingredientes' : 'Nome | preço | descrição')]
    // Título, resumo, descrição e situação do código são escritos direto na prévia (campos próprios do projeto).
    case 'projeto': return [titulo('Nome do projeto'), { chave: 'subtitulo', rotulo: 'Resumo em uma linha', forma: 'linha' }, { chave: 'texto', rotulo: 'Sobre o projeto e o que você usa nele', forma: 'texto' }, { chave: 'preco', rotulo: 'Situação do código', forma: 'linha' }, link('Link do projeto ou repositório', 'https://github.com/seu-usuario/projeto'), itens('Tecnologias', 'Uma por linha. Ex.: React, TypeScript'), imagem('Imagem de capa (opcional)')]
    case 'experiencia': return [titulo('Cargo'), { chave: 'subtitulo', rotulo: 'Empresa ou organização', forma: 'linha' }, { chave: 'preco', rotulo: 'Período (ex.: Jan 2025 — atual)', forma: 'linha' }, { chave: 'texto', rotulo: 'Resumo em uma linha', forma: 'texto' }, itens('Detalhes (um parágrafo por linha)', 'O último parágrafo ganha destaque de crescimento')]
    case 'linha-do-tempo': return [titulo('Título'), itens('Marcos', 'Um por linha. Ex.: 2024 — Lançamento')]
    case 'contato': return [titulo('Texto do botão'), link('WhatsApp, e-mail ou link de pedido', 'https://wa.me/55...  ou  mailto:...'), texto('Observação')]
    case 'depoimento': return [imagem('Foto da pessoa'), titulo('Nome'), { chave: 'subtitulo', rotulo: 'Cargo ou empresa', forma: 'linha' }, texto('Depoimento'), { chave: 'nota', rotulo: 'Nota (1 a 5)', forma: 'nota' }]
    case 'equipe': return [titulo('Título'), itens('Pessoas', 'Nome | Função | link opcional | foto https opcional')]
    case 'mapa': return [titulo('Nome do local'), texto('Endereço'), { chave: 'subtitulo', rotulo: 'Horários', forma: 'linha' }, link('Link do mapa (Google Maps etc.)')]
    case 'cta-fixo': return [titulo('Texto do botão'), texto('Frase de apoio'), link('Para onde leva (WhatsApp, e-mail ou página)')]
    case 'planos': return [titulo('Título'), itens('Planos', 'Nome | preço | detalhes — comece a linha com * para destacar')]
    case 'cena-3d': return [titulo('Título da cena'),texto('Legenda')]
    case 'incorporar': return [titulo('Nome do protótipo (leitores de tela)'), link('Endereço do protótipo no próprio serviço', '/prototipos/gunzel-barber.html?vista=site'), itens('Ajustes do protótipo', 'chave | valor — nome, slogan, desde, endereco, bairro, cep, telefone, horario, instagram, facebook, tiktok, site, comodidades, pagamento; modulo.<nome> | sim/nao; regra.<nome> | número')]
    case 'missoes': return [titulo('Título da jornada'), texto('Instruções'), itens('Missões', 'Nome | pontos (1 a 1000) | pergunta opcional | resposta correta | alternativas')]
    case 'faq': return [titulo('Título'), itens('Perguntas', 'Pergunta | Resposta')]
    case 'indicadores': return [titulo('Título'), itens('Números', '1.200+ | Clientes atendidos')]
    case 'qr': return [titulo('Rótulo (ex.: Site, WhatsApp)'), link('Endereço para o QR Code', 'https://...'), texto('Descrição curta')]
  }
}

// Tipos que podem ser mostrados em grade, lista, destaque ou carrossel com os mesmos dados.
export const TIPOS_COM_FORMATO: ReadonlySet<TipoDeComponente> = new Set(['catalogo', 'grade', 'galeria', 'equipe', 'planos'])

// Campos escritos direto na prévia (clique no texto). O painel não os repete: fica só mídia, links, formato e estrutura.
export const CAMPOS_NA_PREVIA: Partial<Record<TipoDeComponente, ReadonlyArray<CampoDoComponente['chave']>>> = {
  titulo: ['titulo'],
  cardapio: ['titulo'],
  texto: ['texto'],
  imagem: ['titulo'],
  gif: ['titulo'],
  botao: ['titulo'],
  link: ['titulo'],
  contato: ['titulo'],
  icone: ['titulo', 'texto'],
  forma: ['titulo', 'texto'],
  cartao: ['titulo', 'texto', 'subtitulo'],
  container: ['titulo', 'texto'],
  colunas: ['titulo'],
  grade: ['titulo'],
  lista: ['titulo'],
  tabela: ['titulo'],
  catalogo: ['titulo'],
  'linha-do-tempo': ['titulo'],
  formulario: ['titulo'],
  produto: ['titulo', 'texto', 'preco'],
  preco: ['titulo', 'preco'],
  projeto: ['titulo', 'texto', 'subtitulo', 'preco'],
  experiencia: ['titulo', 'texto', 'subtitulo'],
  depoimento: ['titulo', 'subtitulo', 'texto'],
  equipe: ['titulo'],
  mapa: ['titulo', 'texto', 'subtitulo'],
  'cta-fixo': ['titulo', 'texto'],
  planos: ['titulo'],
  faq: ['titulo'],
  missoes: ['titulo', 'texto'],
  'cena-3d':['titulo','texto'],
  incorporar: ['titulo'],
  indicadores: ['titulo'],
}

// Seções prontas: um clique cria a seção inteira com os elementos já organizados (tudo marcado como exemplo).
export interface ElementoDeSecaoPronta { tipo: TipoDeComponente; titulo: string; texto?: string; subtitulo?: string; itens?: string[]; nota?: number; estilo?: EstiloDoSite; formato?: FormatoDeLista; filhos?: ElementoDeSecaoPronta[]; cena3d?: ComponenteDoSite["cena3d"]; exemplo?:boolean }

export interface SecaoPronta {
  chave: string
  rotulo: string
  descricao: string
  titulo: string
  estilo?: EstiloDoSite
  componentes: ElementoDeSecaoPronta[]
}

export function montarSecaoPronta(pronta: SecaoPronta): SecaoDoSite {
  const montar = (item: ElementoDeSecaoPronta): ComponenteDoSite => ({
    ...criarComponente(item.tipo), titulo:item.titulo, texto:item.texto??'', subtitulo:item.subtitulo, nota:item.nota, itens:item.itens??[],
    ...(item.estilo ? {estilo:structuredClone(item.estilo)} : {}),
    ...(item.formato ? {formato:item.formato} : {}),
    ...(item.cena3d ? {cena3d:structuredClone(item.cena3d)} : {}),
    ...(item.exemplo!==undefined ? {exemplo:item.exemplo} : {}),
    ...(item.filhos ? {filhos:item.filhos.map(montar)} : {})
  })
  return {id:idNovo('secao'),titulo:pronta.titulo,visivel:true,estilo:pronta.estilo?structuredClone(pronta.estilo):undefined,componentes:pronta.componentes.map(montar)}
}

export const SECOES_PRONTAS: ReadonlyArray<SecaoPronta> = [
  {chave:'duo-editorial',rotulo:'Dupla editorial imersiva',descricao:'Dois modelos independentes, pontos de produtos e fundo compartilhado',titulo:'Colecao em dupla',estilo:{disposicao:'empilhado'},componentes:[{tipo:'cena-3d',titulo:'NOVA COLECAO',texto:'',cena3d:{passarela:normalizarPassarela({altura:850,telaCheia:true,video:{url:'',inicio:0,fim:10,recorte:'nenhum',escala:90,x:-24,y:0,textoCamada:'atras',fundoTransparente:true},videoSecundario:{url:'',inicio:0,fim:10,recorte:'nenhum',escala:90,x:24,y:0,fundoTransparente:true}})},exemplo:false}]},
  {chave:'vitrine-humana',rotulo:'Vitrine humana imersiva',descricao:'Video recortado, movimento e profundidade; importe sua propria midia',titulo:'Colecao em movimento',estilo:{disposicao:'empilhado'},componentes:[{tipo:'cena-3d',titulo:'',texto:'',cena3d:{passarela:normalizarPassarela({movimento:'rolagem',altura:850,telaCheia:true,video:{url:'',inicio:0,fim:10,recorte:'nenhum',escala:115,x:0,y:0,profundidade:35,fundoTransparente:true,textoCamada:'atras',sombra:20}})},exemplo:false}]},
  {chave:'passarela-editorial',rotulo:'Passarela editorial 3D',descricao:'Desfile tridimensional com luz e movimento',titulo:'Passarela',estilo:{disposicao:'empilhado'},componentes:[{tipo:'cena-3d',titulo:'Moda em movimento',texto:'Explore os looks da coleção.',cena3d:{passarela:normalizarPassarela(undefined)},exemplo:false}]},
  { chave:'bento-studio',rotulo:'Bento editorial',descricao:'Grade assimétrica e blocos livres',titulo:'Possibilidades',estilo:{disposicao:'empilhado'},componentes:[
    {tipo:'titulo',titulo:'Explore as possibilidades'},
    {tipo:'grade',titulo:'',formato:'bento',estilo:{estiloDosCards:'plano'},filhos:[
      {tipo:'cartao',titulo:'O principal',texto:'Apresente sua ideia central.',estilo:{colunasOcupadas:3,linhasOcupadas:2,estiloDosCards:'vidro'}},
      {tipo:'cartao',titulo:'Detalhe',texto:'Um benefício em poucas palavras.',estilo:{colunasOcupadas:1,estiloDosCards:'borda'}},
      {tipo:'cartao',titulo:'Diferencial',texto:'O que torna seu projeto único.',estilo:{colunasOcupadas:1,estiloDosCards:'sombra'}},
      {tipo:'cartao',titulo:'Próximo passo',texto:'Convide o visitante a continuar.',estilo:{colunasOcupadas:4,estiloDosCards:'plano'}}
    ]}
  ]},
  { chave: 'demonstracao', rotulo: 'Demonstração de produto', descricao: 'Vídeo e chamada', titulo: 'Demonstração', estilo:{disposicao:'duas-colunas'}, componentes:[{tipo:'titulo',titulo:'Veja em funcionamento'},{tipo:'texto',titulo:'',texto:'Apresente seu produto'},{tipo:'video',titulo:'Demonstração'},{tipo:'botao',titulo:'Experimentar'}] },
  { chave: 'comparativo', rotulo: 'Comparativo', descricao: 'Tabela de recursos', titulo: 'Comparação', componentes:[{tipo:'titulo',titulo:'Compare as opções'},{tipo:'tabela',titulo:'Recursos',itens:['Recurso | Opção A | Opção B','Característica | Sim | Não']}] },
  { chave: 'estudo-de-caso', rotulo: 'Estudo de caso', descricao: 'Contexto, solução e resultado', titulo:'Estudo de caso', estilo:{disposicao:'duas-colunas'}, componentes:[{tipo:'titulo',titulo:'O desafio'},{tipo:'imagem',titulo:'Imagem do projeto'},{tipo:'cartao',titulo:'Contexto'},{tipo:'cartao',titulo:'Solução'},{tipo:'cartao',titulo:'Resultado'}] },
  { chave: 'galeria-editorial', rotulo: 'Galeria editorial', descricao: 'Imagens e narrativa', titulo:'Galeria editorial', estilo:{disposicao:'duas-colunas'}, componentes:[{tipo:'titulo',titulo:'Conheça nosso trabalho'},{tipo:'texto',titulo:'',texto:'Uma história em imagens'},{tipo:'carrossel',titulo:'Galeria'}] },
  { chave: 'captacao', rotulo: 'Formulário de contato', descricao: 'Chamada e formulário', titulo:'Vamos conversar', estilo:{disposicao:'duas-colunas'}, componentes:[{tipo:'titulo',titulo:'Fale conosco'},{tipo:'texto',titulo:'',texto:'Envie sua mensagem'},{tipo:'formulario',titulo:'Contato',itens:['Nome','E-mail','Mensagem']}] },
  { chave: 'painel-dados', rotulo: 'Painel de dados', descricao: 'Indicadores, gráfico e tabela', titulo:'Resultados', componentes:[{tipo:'titulo',titulo:'Dados e resultados'},{tipo:'indicadores',titulo:'Indicadores',itens:['0 | Indicador']},{tipo:'grafico',titulo:'Evolução',itens:['Jan | 20','Fev | 40']},{tipo:'tabela',titulo:'Detalhes',itens:['Período | Valor','Jan | 20']}] },
  { chave: 'abertura-de-portfolio', rotulo: 'Perfil profissional', descricao: 'Apresentação, resumo e redes', titulo: 'Apresentação', estilo: { apresentacao: 'abertura-de-portfolio', alturaDaSecao: 'tela' }, componentes: [{tipo:'titulo', titulo:'Seu nome e profissão'}, {tipo:'texto',titulo:'',texto:'Conte sua trajetória'}, {tipo:'link',titulo:'LinkedIn'}, {tipo:'link',titulo:'GitHub'}] },
  { chave: 'grade-de-competencias', rotulo: 'Competências', descricao: 'Cards em grade', titulo: 'Competências', estilo: { apresentacao: 'grade-de-competencias' }, componentes: [{tipo:'cartao',titulo:'Competência 1'}, {tipo:'cartao',titulo:'Competência 2'}, {tipo:'cartao',titulo:'Competência 3'}] },
  { chave: 'lista-de-projetos', rotulo: 'Projetos', descricao: 'Capa, detalhes e tecnologias', titulo: 'Projetos', estilo: { apresentacao: 'lista-de-projetos' }, componentes: [{tipo:'projeto',titulo:'Projeto principal'}, {tipo:'projeto',titulo:'Outro projeto'}] },
  { chave: 'trajetoria-profissional', rotulo: 'Experiência', descricao: 'Trajetória em linha do tempo', titulo: 'Experiência', estilo: { apresentacao: 'trajetoria-profissional' }, componentes: [{tipo:'experiencia',titulo:'Cargo'}, {tipo:'experiencia',titulo:'Experiência anterior'}] },
  { chave: 'contato-de-portfolio', rotulo: 'Redes e contato', descricao: 'Fechamento profissional', titulo: 'Contato', estilo: { apresentacao: 'contato-de-portfolio' }, componentes: [{tipo:'titulo',titulo:'Vamos conversar?'}, {tipo:'link',titulo:'LinkedIn'}, {tipo:'link',titulo:'E-mail'}] },
  { chave: 'abertura-com-marca', rotulo: 'Marca em movimento', descricao: 'Logotipo animado e título', titulo: 'Abertura', estilo: { apresentacao: 'abertura-com-marca', alturaDaSecao: 'tela', disposicao: 'duas-colunas' }, componentes: [{tipo:'marca-animada',titulo:'Sua marca'}, {tipo:'titulo',titulo:'Sua empresa'}, {tipo:'texto',titulo:'',texto:'O que você faz'}, {tipo:'link',titulo:'Conheça nossos produtos'}] },
  { chave: 'vitrine-de-paineis', rotulo: 'Vitrine de produtos', descricao: 'Imagem e texto alternados', titulo: 'Produtos', estilo: { apresentacao: 'vitrine-de-paineis', disposicao:'vitrine' }, componentes: [{tipo:'titulo',titulo:'Conheça nossos produtos'}, {tipo:'texto',titulo:'',texto:'O que oferecemos'}, {tipo:'produto',titulo:'Produto 1'}, {tipo:'produto',titulo:'Produto 2'}] },
  { chave: 'titulo-e-lista-numerada', rotulo: 'Serviços numerados', descricao: 'Título e lista lateral', titulo: 'Serviços', estilo: { apresentacao: 'titulo-e-lista-numerada', disposicao:'duas-colunas' }, componentes: [{tipo:'titulo',titulo:'Nossos serviços'}, {tipo:'texto',titulo:'',texto:'Como podemos ajudar'}, {tipo:'lista',titulo:'',itens:['Serviço 1','Serviço 2','Serviço 3']}] },
  { chave: 'fechamento-em-faixa', rotulo: 'Fechamento', descricao: 'Chamada e créditos', titulo: 'Fechamento', estilo: { apresentacao: 'fechamento-em-faixa' }, componentes: [{tipo:'titulo',titulo:'Conheça nossa empresa'}, {tipo:'texto',titulo:'',texto:'Entre em contato'}, {tipo:'link',titulo:'Saiba mais'}] },
  { chave: 'abertura-de-loja', rotulo: 'Abertura de loja', descricao: 'Imagem em movimento e chamada', titulo: 'Abertura da loja', estilo: { apresentacao:'abertura-de-loja', alturaDaSecao:'tela', disposicao:'a-direita' }, componentes: [{tipo:'titulo',titulo:'Conheça nossos sabores'}, {tipo:'texto',titulo:'',texto:'Escolha seu pedido'}, {tipo:'botao',titulo:'Ver cardápio'}, {tipo:'fluxo',titulo:''}] },
  { chave: 'abertura-mosaico', rotulo: 'Abertura em mosaico', descricao: 'Fotos em tela cheia com título, texto e botão', titulo: 'Início', estilo: { alturaDaSecao:'tela' }, componentes: [{tipo:'titulo',titulo:'Nome do seu negócio'}, {tipo:'texto',titulo:'',texto:'Uma frase curta que apresenta a experiência.'}, {tipo:'botao',titulo:'Começar'}, {tipo:'galeria',titulo:'Fotos da abertura',formato:'quebra-cabeca'}] },
  { chave: 'cardapio-com-pedido', rotulo: 'Cardápio interativo', descricao: 'Categorias, produtos e adicionais', titulo: 'Cardápio', componentes: [{tipo:'cardapio',titulo:'Cardápio'}] },
  { chave: 'hero', rotulo: 'Hero', descricao: 'Abertura com título, frase e botão', titulo: 'Início', componentes: [{ tipo: 'titulo', titulo: 'Título principal do seu site' }, { tipo: 'texto', titulo: '', texto: 'Uma frase curta que explica o que você faz e para quem.' }, { tipo: 'botao', titulo: 'Fale com a gente' }] },
  { chave: 'destaques', rotulo: 'Destaques', descricao: 'Três diferenciais em cartões', titulo: 'Destaques', componentes: [{ tipo: 'grade', titulo: 'Por que escolher a gente', itens: ['Qualidade — conte aqui seu primeiro diferencial', 'Atendimento — conte aqui o segundo', 'Preço justo — conte aqui o terceiro'] }] },
  { chave: 'depoimentos', rotulo: 'Depoimentos', descricao: 'Três pessoas falando bem de você', titulo: 'Depoimentos', componentes: [{ tipo: 'depoimento', titulo: 'Nome da pessoa', subtitulo: 'Cargo ou empresa', texto: 'Escreva aqui o que a pessoa disse sobre o seu trabalho.', nota: 5 }, { tipo: 'depoimento', titulo: 'Outra pessoa', subtitulo: 'Cargo ou empresa', texto: 'Um segundo depoimento curto e sincero.', nota: 5 }] },
  { chave: 'precos', rotulo: 'Preços', descricao: 'Planos ou tamanhos com valores', titulo: 'Preços', componentes: [{ tipo: 'planos', titulo: 'Escolha o seu plano', itens: ['Básico | R$ 49 | O essencial para começar', '* Completo | R$ 99 | O mais escolhido', 'Premium | R$ 199 | Tudo incluído'] }] },
  { chave: 'equipe', rotulo: 'Equipe', descricao: 'Cartões com as pessoas da equipe', titulo: 'Equipe', componentes: [{ tipo: 'equipe', titulo: 'Quem faz acontecer', itens: ['Nome da pessoa | Função', 'Outra pessoa | Função', 'Mais uma pessoa | Função'] }] },
  { chave: 'faq', rotulo: 'Perguntas frequentes', descricao: 'Perguntas e respostas que abrem e fecham', titulo: 'Perguntas frequentes', componentes: [{ tipo: 'faq', titulo: 'Tire suas dúvidas', itens: ['Como funciona? | Explique aqui em poucas palavras.', 'Quanto tempo leva? | Informe o prazo.', 'Como pago? | Informe as formas de pagamento.'] }] },
  { chave: 'contato', rotulo: 'Contato e mapa', descricao: 'Endereço, horários e botão de contato', titulo: 'Contato', componentes: [{ tipo: 'mapa', titulo: 'Onde estamos', texto: 'Rua Exemplo, 123 — Cidade', subtitulo: 'Seg a sex, 9h às 18h' }, { tipo: 'contato', titulo: 'Chamar no WhatsApp' }] },
  { chave: 'galeria', rotulo: 'Galeria', descricao: 'Fotos em grade, lista ou carrossel', titulo: 'Galeria', componentes: [{ tipo: 'galeria', titulo: 'Nossos trabalhos' }] },
  { chave: 'numeros', rotulo: 'Números', descricao: 'Indicadores que passam confiança', titulo: 'Em números', componentes: [{ tipo: 'indicadores', titulo: 'Resultados', itens: ['500+ | Clientes atendidos', '10 anos | De experiência', '4,9 | Nota média'] }] },
]
