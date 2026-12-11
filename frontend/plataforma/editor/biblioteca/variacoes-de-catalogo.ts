import { criarComponente,idNovo,type ComponenteDoSite,type EstiloDoSite,type SecaoDoSite,type TipoDeComponente,type AparenciaDoSite } from '../../../sites-gerados/documento-do-site/modelo-site'

export interface VarianteDeElemento {chave:string;rotulo:string;categoria:string;termos:string;receita:ComponenteDoSite}
const elemento=(chave:string,rotulo:string,categoria:string,tipo:TipoDeComponente,estilo:EstiloDoSite={},extra:Partial<ComponenteDoSite>={}):VarianteDeElemento=>({
 chave,rotulo,categoria,termos:tipo+' '+categoria+' '+rotulo,
 receita:{...criarComponente(tipo),...extra,estilo,exemplo:true}
})
export const VARIANTES_ADICIONAIS:VarianteDeElemento[]=[
 elemento('titulo-impacto','Título de impacto','Tipografia','titulo',{tamanhoDoTexto:180,alinhamento:'esquerda'}),
 elemento('titulo-editorial','Título editorial','Tipografia','titulo',{fonte:'garamond',tamanhoDoTexto:160,alinhamento:'centro'}),
 elemento('titulo-gradiente','Título em gradiente','Tipografia','titulo',{textoEmDegrade:true,tamanhoDoTexto:145}),
 elemento('titulo-ultima-linha','Título com última linha em destaque','Tipografia','titulo',{destacarUltimaLinha:true,tamanhoDoTexto:140}),
 elemento('texto-lead','Introdução ampla','Tipografia','texto',{tamanhoDoTexto:135,larguraPercentual:90}),
 elemento('texto-legenda','Legenda discreta','Tipografia','texto',{tamanhoDoTexto:75,alinhamento:'centro'}),
 elemento('botao-pilula','Botão arredondado','Botões e links','botao',{estiloDosBotoes:'pilula',raioDaBorda:32}),
 elemento('botao-contorno','Botão com contorno','Botões e links','botao',{estiloDosBotoes:'contorno'}),
 elemento('botao-gradiente','Botão em gradiente','Botões e links','botao',{estiloDosBotoes:'gradiente'}),
 elemento('botao-quadrado','Botão geométrico','Botões e links','botao',{estiloDosBotoes:'quadrado',raioDaBorda:0}),
 elemento('botao-sublinhado','Chamada editorial','Botões e links','botao',{estiloDosBotoes:'sublinhado'}),
 elemento('foto-quadrada','Foto quadrada','Fotografia','imagem',{proporcaoDaImagem:'1/1',raioDaBorda:16}),
 elemento('foto-retrato','Retrato vertical','Fotografia','imagem',{proporcaoDaImagem:'3/4',raioDaBorda:8}),
 elemento('foto-panoramica','Foto panorâmica','Fotografia','imagem',{proporcaoDaImagem:'16/9',larguraPercentual:100}),
 elemento('foto-pb','Fotografia em preto e branco','Fotografia','imagem',{filtroDaImagem:'cinza',proporcaoDaImagem:'4/3'}),
 elemento('foto-sepia','Fotografia vintage','Fotografia','imagem',{filtroDaImagem:'sepia',proporcaoDaImagem:'4/3'}),
 elemento('galeria-editorial','Galeria editorial','Fotografia','galeria',{raioDaBorda:0},{formato:'lista'}),
 elemento('galeria-bento','Galeria bento','Fotografia','galeria',{raioDaBorda:12},{formato:'bento'}),
 elemento('galeria-quebra-cabeca','Galeria quebra-cabeça','Fotografia','galeria',{raioDaBorda:0},{formato:'quebra-cabeca'}),
 elemento('galeria-deslizante','Galeria deslizante','Fotografia','galeria',{raioDaBorda:16},{formato:'carrossel'}),
 elemento('card-vidro','Card de vidro','Cards e blocos','cartao',{estiloDosCards:'vidro',raioDaBorda:20}),
 elemento('card-sombra','Card elevado','Cards e blocos','cartao',{estiloDosCards:'sombra',sombra:'forte',raioDaBorda:16}),
 elemento('card-contorno','Card contornado','Cards e blocos','cartao',{estiloDosCards:'contornado',raioDaBorda:8}),
 elemento('card-editorial','Card editorial','Cards e blocos','cartao',{estiloDosCards:'plano',raioDaBorda:0}),
 elemento('card-foto','Card com fotografia','Cards e blocos','cartao',{estiloDosCards:'borda',proporcaoDaImagem:'16/9'}),
 elemento('container-neutro','Container com bordas suaves','Cards e blocos','container',{raioDaBorda:24,espacamento:24}),
 elemento('grade-bento','Grade bento','Estruturas','grade',{estiloDosCards:'borda'},{formato:'bento'}),
 elemento('grade-lista','Grade em lista','Estruturas','grade',{estiloDosCards:'plano'},{formato:'lista'}),
 elemento('grade-destaque','Grade com destaque','Estruturas','grade',{estiloDosCards:'sombra'},{formato:'destaque'}),
 elemento('planos-contorno','Comparativo de planos contornado','Comercial','planos',{estiloDosCards:'contornado'},{formato:'grade'}),
 elemento('planos-lista','Planos em lista','Comercial','planos',{estiloDosCards:'plano'},{formato:'lista'}),
 elemento('catalogo-vitrine','Catálogo com destaque','Comercial','catalogo',{estiloDosCards:'sombra'},{formato:'destaque'}),
 elemento('catalogo-slide','Catálogo em carrossel','Comercial','catalogo',{estiloDosCards:'borda'},{formato:'carrossel'}),
 elemento('indicadores-destaque','Indicadores de impacto','Dados','indicadores',{tamanhoDoTexto:130,alinhamento:'centro'}),
 elemento('grafico-card','Gráfico em destaque','Dados','grafico',{corDeDestaque:'#005862',raioDaBorda:16}),
 elemento('tabela-compacta','Tabela compacta','Dados','tabela',{espacamento:12,tamanhoDoTexto:85}),
 elemento('faq-limpo','FAQ minimalista','Informações','faq',{raioDaBorda:0,espacamento:16}),
 elemento('depoimento-elevado','Depoimento elevado','Confiança','depoimento',{sombra:'suave',raioDaBorda:20}),
 elemento('equipe-horizontal','Equipe em carrossel','Confiança','equipe',{raioDaBorda:12},{formato:'carrossel'}),
 elemento('projeto-capa','Projeto com capa ampla','Profissional','projeto',{proporcaoDaImagem:'16/9',raioDaBorda:12}),
 elemento('projeto-editorial','Projeto editorial','Profissional','projeto',{estiloDosCards:'plano',raioDaBorda:0}),
 elemento('forma-translucida','Forma translúcida','Decoração','forma',{opacidade:60,raioDaBorda:20}),
 elemento('icone-central','Ícone centralizado','Decoração','icone',{alinhamento:'centro',tamanhoDoTexto:160})
]
type DefSecao={chave:string;rotulo:string;categoria:string;tipos:TipoDeComponente[];estilo:EstiloDoSite}
const blocos:DefSecao[]=[
 {chave:'capa-editorial',rotulo:'Capa de revista',categoria:'Aberturas',tipos:['titulo','texto','imagem','link'],estilo:{disposicao:'duas-colunas',alturaDaSecao:'tela',varianteDoHero:'editorial'}},
 {chave:'capa-central',rotulo:'Abertura central com vídeo',categoria:'Aberturas',tipos:['titulo','texto','video','botao'],estilo:{varianteDoHero:'centralizado'}},
 {chave:'vitrine-dupla',rotulo:'Vitrine com dois produtos',categoria:'Comercial',tipos:['titulo','produto','produto','botao'],estilo:{disposicao:'vitrine'}},
 {chave:'conversao',rotulo:'Conversão e comparação',categoria:'Comercial',tipos:['titulo','planos','faq','contato'],estilo:{estiloDosCards:'borda'}},
 {chave:'painel-metricas',rotulo:'Dashboard de indicadores',categoria:'Dados',tipos:['titulo','indicadores','grafico','tabela'],estilo:{disposicao:'duas-colunas',estiloDosCards:'sombra'}},
 {chave:'portfolio-cases',rotulo:'Vitrine de estudos de caso',categoria:'Profissional',tipos:['titulo','projeto','projeto','link'],estilo:{disposicao:'vitrine'}},
 {chave:'trajetoria-equipe',rotulo:'Trajetória e equipe',categoria:'Institucional',tipos:['titulo','linha-do-tempo','equipe','depoimento'],estilo:{disposicao:'duas-colunas'}},
 {chave:'galeria-relato',rotulo:'Narrativa fotográfica',categoria:'Mídia',tipos:['titulo','imagem','texto','galeria'],estilo:{disposicao:'duas-colunas'}},
 {chave:'evento',rotulo:'Evento e inscrição',categoria:'Eventos',tipos:['titulo','texto','linha-do-tempo','formulario'],estilo:{disposicao:'duas-colunas'}},
 {chave:'menu-vitrine',rotulo:'Menu de destaques',categoria:'Cardápio',tipos:['titulo','catalogo','produto','contato'],estilo:{disposicao:'vitrine'}},
 {chave:'contato-lateral',rotulo:'Contato com mapa e formulário',categoria:'Contato',tipos:['titulo','mapa','formulario'],estilo:{disposicao:'duas-colunas'}},
 {chave:'faixa-final',rotulo:'Fechamento com chamada',categoria:'Rodapés e fechamento',tipos:['titulo','texto','botao','link'],estilo:{apresentacao:'fechamento-em-faixa'}}
]
export const BLOCOS_ADICIONAIS=blocos.map(b=>({chave:b.chave,rotulo:b.rotulo,categoria:b.categoria,termos:b.tipos.join(' ')+' '+b.categoria+' '+b.rotulo,receita:{id:idNovo('secao'),titulo:b.rotulo,visivel:true,estilo:b.estilo,componentes:b.tipos.map(criarComponente)} as SecaoDoSite}))

type EstiloVisual={chave:string;rotulo:string;categoria:string;receita:Partial<AparenciaDoSite>}
const paleta=(fundo:string,texto:string,acento:string,card:string):Partial<AparenciaDoSite>=>({tipoDeFundo:'solido',corDeFundo:fundo,corDoTexto:texto,corDosTitulos:texto,corDeDestaque:acento,corDoLink:acento,corDoBotao:acento,corDoCard:card})
export const APARENCIAS_ADICIONAIS:EstiloVisual[]=[
 {chave:'grafite-petroleo',rotulo:'Grafite e petróleo',categoria:'Paletas',receita:paleta('#242425','#f4f7f8','#59c4cf','#30373a')},
 {chave:'papel-editorial',rotulo:'Papel editorial',categoria:'Paletas',receita:paleta('#f5f0e8','#2e211b','#80513d','#ffffff')},
 {chave:'noite-violeta',rotulo:'Noite violeta',categoria:'Paletas',receita:paleta('#171329','#f3eefe','#bea9ff','#292340')},
 {chave:'neutro-verde',rotulo:'Verde natural',categoria:'Paletas',receita:paleta('#f0f5ee','#1d392b','#28663b','#ffffff')},
 {chave:'oceano',rotulo:'Oceano profundo',categoria:'Paletas',receita:paleta('#092333','#e9f9ff','#67cde8','#153b4d')},
 {chave:'acai-rosado',rotulo:'Açaí e framboesa',categoria:'Paletas',receita:paleta('#2e1248','#fff5ff','#ff9dc5','#481e67')},
 {chave:'preto-ambar',rotulo:'Preto e âmbar',categoria:'Paletas',receita:paleta('#191919','#fff7e8','#f6b94e','#262626')},
 {chave:'azul-claro',rotulo:'Azul em porcelana',categoria:'Paletas',receita:paleta('#eef5fa','#102a43','#285b9b','#ffffff')},
 {chave:'gradiente-oceano',rotulo:'Degradê oceânico',categoria:'Fundos',receita:{tipoDeFundo:'degrade',inicioDoDegrade:'#092333',fimDoDegrade:'#005862',corDeFundo:'#092333',corDoTexto:'#ffffff',corDosTitulos:'#ffffff',anguloDoDegrade:135}},
 {chave:'gradiente-aurora',rotulo:'Degradê aurora',categoria:'Fundos',receita:{tipoDeFundo:'degrade',inicioDoDegrade:'#2b1848',fimDoDegrade:'#124c51',corDeFundo:'#2b1848',corDoTexto:'#ffffff',corDosTitulos:'#ffffff',anguloDoDegrade:120}},
 {chave:'tipografia-editorial',rotulo:'Tipografia editorial',categoria:'Tipografia',receita:{fonteDosTitulos:'garamond',fonte:'sans',escalaDeTexto:'grande',pesoDosTitulos:600,alturaDaLinha:160}},
 {chave:'tipografia-tecnica',rotulo:'Tipografia técnica',categoria:'Tipografia',receita:{fonteDosTitulos:'sans',fonte:'sans',pesoDosTitulos:800,espacoEntreLetras:-2,escalaDeTexto:'media'}},
 {chave:'cartoes-vidro',rotulo:'Cartões de vidro',categoria:'Acabamentos',receita:{estiloDosCards:'vidro',raioDaBorda:20,sombra:'suave'}},
 {chave:'cartoes-precisos',rotulo:'Cartões geométricos',categoria:'Acabamentos',receita:{estiloDosCards:'contornado',raioDaBorda:0,contornos:'padrao'}},
 {chave:'estrutura-ampla',rotulo:'Composição panorâmica',categoria:'Composição',receita:{larguraDaPagina:'total',varianteDoHero:'fundo-cheio',varianteDoCabecalho:'transparente',varianteDoRodape:'colunas'}},
 {chave:'estrutura-editorial',rotulo:'Composição editorial',categoria:'Composição',receita:{varianteDoHero:'editorial',varianteDoCabecalho:'minimo',varianteDoRodape:'centralizado',estiloEditorial:true}}
]
