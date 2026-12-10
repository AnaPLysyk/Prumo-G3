import { aparenciaInicial, criarComponente, idNovo, type ComponenteDoSite, type SecaoDoSite, type TipoDeComponente, type WebsiteDocument } from '../documento-do-site/modelo-site'
import { CAPTURA_PRUMO_G3, CAPTURA_CARDAPIO, LOGOTIPO_G3 } from './modelo-g3-imagens'
import { MALHA_G3, MALHA_G3_LARGURA } from './modelo-g3-malha'

const c = (tipo: TipoDeComponente, dados: Partial<ComponenteDoSite>): ComponenteDoSite => ({ ...criarComponente(tipo), exemplo: false, ...dados })
const s = (id: string, titulo: string, componentes: ComponenteDoSite[], estilo: SecaoDoSite['estilo'] = {}): SecaoDoSite => ({id, titulo, visivel:true, noMenu:['studio-recursos','studio-design','studio-assistente'].includes(id), componentes, estilo})
const texto = (value: string) => c('texto',{titulo:'',texto:value})
const titulo = (value: string) => c('titulo',{titulo:value})
const card = (name: string, value: string) => c('cartao',{titulo:name,texto:value})
const link = (name: string, href: string) => c('link',{titulo:name,link:href})
const fragmentos = {ativo:true,cor:'#9abbbd',quantidade:48,tamanhoMaximo:15,intensidadeMetalica:70,velocidade:17,comportamento:'repulsao' as const,forca:65,raio:140,protegerConteudo:true}
const escuro = {corDeFundo:'#081416',corDosTitulos:'#eff8f7',corDoTexto:'#b8cece',corDeDestaque:'#8fe0d9'}
const claro = {corDeFundo:'#e0eeeb',corDosTitulos:'#112e30',corDoTexto:'#325355',corDeDestaque:'#005862',corDoCard:'#edf6f3',corDaBorda:'#9cbab6',corDoLink:'#005862'}

export function criarSitePrumoG3(): WebsiteDocument {
  return {
    versao:1,nome:'Prumo G3 | Studio',logo:LOGOTIPO_G3,tipo:'software',segmento:'software',
    aparencia:{...aparenciaInicial('software','software'),...escuro,corDoBotao:'#005862',corDoLink:'#92ded8',corDaBorda:'#294246',corDoCard:'#102327',tipoDeFundo:'solido',fonte:'helvetica',fonteDosTitulos:'helvetica',composicao:'minimalista',varianteDoCabecalho:'solido',estruturaDoSite:'padrao',larguraDaPagina:'total',larguraMaxima:1440,espacamento:44,raioDaBorda:12,sombra:'nenhuma',pesoDosTitulos:500,contornos:'nenhum',fundoUniforme:true},
    chamada:{texto:'Criar meu site',link:'/'},
    rodape:{esquerda:'Prumo G3 · G3',direita:'Design, tecnologia e qualidade'},
    paginas:[{id:idNovo('pagina'),titulo:'Início',slug:'/',inicial:true,secoes:[
      {...s('studio-inicio','',[
        c('marca-animada',{titulo:'Marca G3',midia:LOGOTIPO_G3,marca:{malha:MALHA_G3,malhaLargura:MALHA_G3_LARGURA,controlesFora:false,abertura:false,ruptura:false,rupturaNaRolagem:true},estilo:{larguraPercentual:50,alinhamento:'centro'}}),
        titulo('Sua ideia.\nSeu universo digital.'),
        texto('Prumo G3 é um estúdio visual para criar, personalizar e publicar sites com identidade própria.'),
        link('Explore os recursos','#studio-recursos')
      ],{...escuro,apresentacao:'comum',varianteDoHero:'centralizado',alturaDaSecao:'auto',alturaMinima:690,alturaMinimaNoCelular:540,disposicao:'empilhado',tipoDeFundo:'degrade-radial',inicioDoDegrade:'#17474a',fimDoDegrade:'#050a0b',fragmentos}),noMenu:false},
      s('studio-recursos','Recursos',[
        titulo('Da primeira seção à publicação.'),
        texto('Tudo começa com uma página. Organize elementos, construa a identidade visual e confira o resultado em diferentes resoluções.'),
        c('produto',{titulo:'Editor visual',subtitulo:'Conteúdo e aparência',texto:'Seções, cards, imagens, textos e links editáveis. Personalize fundos, cores, tipografia e composição.',midia:CAPTURA_PRUMO_G3,alt:'Tela de entrada do Prumo G3',preco:'01 / CRIAÇÃO',itens:['Seções','Elementos','Design responsivo'],estilo:escuro}),
        c('produto',{titulo:'Experiências interativas',subtitulo:'Exemplo de cardápio',texto:'Combine um catálogo com categorias, complementos, pedidos e encaminhamento ao WhatsApp.',midia:CAPTURA_CARDAPIO,alt:'Exemplo de cardápio criado com o Prumo G3',preco:'02 / INTERAÇÃO',itens:['Cardápio','Movimento','WhatsApp'],estilo:claro})
      ],{...escuro,apresentacao:'vitrine-de-paineis',disposicao:'vitrine',rotuloNumerado:'01 / RECURSOS'}),
      s('studio-design','Design',[
        titulo('A liberdade está nos detalhes.'),
        texto('O visual pode mudar de uma seção para outra. Combine fundos, grades, efeitos de movimento e elementos aninhados.'),
        c('grade',{titulo:'Possibilidades',formato:'bento',estilo:{estiloDosCards:'plano'},filhos:[{...card('Composição','Grades assimétricas, colunas, containers e seções editoriais.'),estilo:{colunasOcupadas:2,linhasOcupadas:2,estiloDosCards:'vidro'}},{...card('Identidade','Paletas, fontes, degradês e imagens.'),estilo:{colunasOcupadas:2,estiloDosCards:'borda'}},{...card('Movimento','Fragmentos metálicos, marca animada e efeitos contínuos.'),estilo:{colunasOcupadas:2,estiloDosCards:'borda'}},{...card('Responsividade','Prévia e ajustes independentes de largura e texto em celular, tablet e computador.'),estilo:{colunasOcupadas:4,estiloDosCards:'plano'}}]})
      ],{...claro,tipoDeFundo:'degrade-radial',inicioDoDegrade:'#f3f8f6',fimDoDegrade:'#c9e1df',apresentacao:'comum'}),
      s('studio-assistente','Assistente',[
        titulo('Uma conversa faz parte da experiência.'),
        texto('O assistente deste site demonstra fluxos de perguntas, respostas e decisões. Experimente perguntar como criar, publicar ou personalizar seu site.'),
        c('grade',{titulo:'Explore a conversa',filhos:[card('Entender','Descubra qual estrutura combina com seu projeto.'),card('Orientar','Receba instruções sobre os recursos existentes.'),card('Responder','Encontre respostas configuradas para este site.')]})
      ],{...escuro,tipoDeFundo:'degrade-radial',inicioDoDegrade:'#163c42',fimDoDegrade:'#081416',fragmentos}),
      s('studio-processo','Como funciona',[
        titulo('Crie. Refine. Publique.'),
        texto('Um fluxo de trabalho em quatro etapas, com controle sobre o rascunho e a versão publicada.'),
        c('lista',{titulo:'',itens:['Escolha um modelo ou comece em branco','Organize as seções e seus elementos','Ajuste aparência e teste as resoluções','Configure o assistente e publique']})
      ],{...claro,apresentacao:'titulo-e-lista-numerada',disposicao:'duas-colunas',rotuloNumerado:'03 / PROCESSO'}),
      s('studio-duvidas','Dúvidas',[
        titulo('Antes de começar'),
        c('faq',{titulo:'',itens:['Preciso programar? | Não para usar os recursos visuais do editor.','Posso alterar meu site depois? | Sim, edite o rascunho e publique as alterações.','Posso testar no celular? | Sim, use a prévia responsiva.','O assistente inventa respostas? | Ele usa os fluxos configurados e sinaliza assuntos que não conhece.']})
      ],escuro),
      s('studio-final','Começar',[
        titulo('Construa algo que tenha a sua identidade.'),
        texto('Conheça o editor e experimente as possibilidades.'),
        link('Abrir Prumo G3','/'),
        link('Documentação','/documentacao'),
        link('Exemplos de sites','/exemplos')
      ],{...escuro,apresentacao:'fechamento-em-faixa',faixaEsquerda:'PRUMO G3',faixaDireita:'G3 / ESTÚDIO DIGITAL',fragmentos})
    ]}]
  }
}
