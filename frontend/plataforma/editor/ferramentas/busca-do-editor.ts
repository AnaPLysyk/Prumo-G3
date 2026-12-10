import type {TipoDeComponente} from '../../../sites-gerados/documento-do-site/modelo-site'
export const normalizarBusca=(valor:string)=>valor.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function correspondeBusca(consulta:string,...campos:string[]){
 const base=normalizarBusca(campos.join(' '))
 return normalizarBusca(consulta).split(/\s+/).filter(Boolean).every(p=>base.includes(p))
}
export const APELIDOS:Partial<Record<TipoDeComponente,string>>={
 incorporar:'prototipo incorporado iframe pagina externa embed',
 'cena-3d':'webgl threejs objeto tridimensional modelo cubo esfera anel 3d',
 missoes:'gamificação jogo game desafio pontos xp conquista recompensa jornada',
 titulo:'headline heading manchete cabeçalho chamada',texto:'parágrafo descrição escrita',imagem:'foto fotografia picture banner',video:'filme mídia mp4',gif:'animação imagem animada',botao:'button ação comprar',link:'url endereço hiperlink',icone:'símbolo emoji desenho',forma:'shape círculo quadrado decoração',cartao:'card caixa bloco cartão',container:'grupo recipiente caixa',colunas:'layout lado a lado',grade:'grid bento mosaico',galeria:'fotos imagens portfólio',carrossel:'slider slides galeria',grafico:'chart dados estatística',tabela:'excel planilha dados',formulario:'form cadastro mensagem contato',produto:'item loja pizza hambúrguer açaí',cardapio:'menu comida pedido restaurante pizza hambúrguer',catalogo:'vitrine coleção loja',preco:'valor custo',planos:'assinatura preço mensal',faq:'dúvidas perguntas respostas',depoimento:'avaliação feedback',mapa:'localização endereço horários',whatsapp:'zap wpp mensagem pedido',fluxo:'cascata movimento contínuo mídia', 'marca-animada':'logo logotipo animação 3d', 'linha-do-tempo':'timeline história etapas', 'cta-fixo':'botão flutuante chamada'
}
