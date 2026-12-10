import type { WebsiteDocument } from '../documento-do-site/modelo-site'

// Exemplo fictício, sem associação com estabelecimento ou pessoa real.
const modelo: WebsiteDocument = {
  "nome": "BARBEARIA DEMO",
  "tipo": "servicos",
  "rodape": {
    "direita": "Demonstração do Prumo G3 · Nenhum atendimento real",
    "esquerda": "Barbearia Demo · Exemplo fictício"
  },
  "versao": 1,
  "chamada": {
    "link": "#navalha-agenda",
    "texto": "Agendar horário"
  },
  "legenda": "ESTABELECIMENTO FICTÍCIO",
  "paginas": [
    {
      "id": "pagina-inicial",
      "slug": "/",
      "noMenu": true,
      "secoes": [
        {
          "id": "navalha-inicio",
          "estilo": {
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "corDeFundo": "#111110",
            "corDoTexto": "#fff9ee",
            "disposicao": "vitrine",
            "tipoDeFundo": "degrade-radial",
            "alturaMinima": 620,
            "fimDoDegrade": "#111110",
            "corDosTitulos": "#ffffff",
            "corSobreposta": "#111110",
            "inicioDoDegrade": "#443126",
            "opacidadeSobreposta": 0
          },
          "noMenu": true,
          "titulo": "Início",
          "visivel": true,
          "componentes": [
            {
              "id": "navalha-marca",
              "link": "",
              "tipo": "titulo",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "",
              "estilo": {
                "tamanhoDoTexto": 175
              },
              "titulo": "O CORTE.\nA ATITUDE.",
              "exemplo": false
            },
            {
              "id": "navalha-intro",
              "link": "",
              "tipo": "texto",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "Precisão no corte. Personalidade em cada detalhe. Reserve seu momento ou encontre um barbeiro disponível agora.",
              "titulo": "",
              "exemplo": false
            },
            {
              "id": "navalha-cta",
              "link": "#navalha-agenda",
              "tipo": "botao",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "",
              "titulo": "RESERVE SEU HORÁRIO",
              "exemplo": false
            }
          ]
        },
        {
          "id": "navalha-servicos",
          "estilo": {
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "corDeFundo": "#111110",
            "corDoTexto": "#e6ded1",
            "disposicao": "vitrine",
            "tipoDeFundo": "solido",
            "corDosTitulos": "#fff9ee"
          },
          "noMenu": true,
          "titulo": "Serviços",
          "visivel": true,
          "componentes": [
            {
              "id": "navalha-titulo",
              "link": "",
              "tipo": "titulo",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "",
              "titulo": "A ARTE DO CORTE.",
              "exemplo": false
            },
            {
              "id": "navalha-grade",
              "link": "",
              "tipo": "grade",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "",
              "filhos": [
                {
                  "id": "navalha-corte",
                  "link": "#navalha-agenda",
                  "tipo": "produto",
                  "itens": [],
                  "midia": "",
                  "preco": "R$ 45,00",
                  "texto": "30 min · Acabamento preciso e personalidade.",
                  "titulo": "Corte clássico",
                  "exemplo": false
                },
                {
                  "id": "navalha-degrade",
                  "link": "#navalha-agenda",
                  "tipo": "produto",
                  "itens": [],
                  "midia": "",
                  "preco": "R$ 55,00",
                  "texto": "45 min · Estilo e técnica em cada detalhe.",
                  "titulo": "Corte degradê",
                  "exemplo": false
                },
                {
                  "id": "navalha-barba",
                  "link": "#navalha-agenda",
                  "tipo": "produto",
                  "itens": [],
                  "midia": "",
                  "preco": "R$ 35,00",
                  "texto": "30 min · Cuidado e definição.",
                  "titulo": "Barba completa",
                  "exemplo": false
                },
                {
                  "id": "navalha-combo",
                  "link": "#navalha-agenda",
                  "tipo": "produto",
                  "itens": [],
                  "midia": "",
                  "preco": "R$ 75,00",
                  "texto": "60 min · Uma experiência completa.",
                  "titulo": "Corte + barba",
                  "exemplo": false
                }
              ],
              "titulo": "",
              "exemplo": false,
              "formato": "grade"
            }
          ]
        },
        {
          "id": "navalha-agenda",
          "estilo": {
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "corDeFundo": "#111110",
            "corDoTexto": "#e6ded1",
            "disposicao": "vitrine",
            "tipoDeFundo": "solido",
            "corDosTitulos": "#fff9ee"
          },
          "noMenu": true,
          "titulo": "Agendamento",
          "visivel": true,
          "componentes": [
            {
              "id": "navalha-agenda-titulo",
              "link": "",
              "tipo": "titulo",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "",
              "titulo": "NO SEU TEMPO.",
              "exemplo": false
            },
            {
              "id": "navalha-reserva",
              "link": "",
              "tipo": "formulario",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "Escolha seu próximo corte. Marque com antecedência ou entre na fila de atendimento imediato.",
              "titulo": "Escolha seu atendimento",
              "exemplo": false,
              "agendamento": {
                "dias": [
                  1,
                  2,
                  3,
                  4,
                  5,
                  6
                ],
                "abertura": "09:00",
                "servicos": [
                  {
                    "id": "corte",
                    "nome": "Corte clássico",
                    "duracao": 30,
                    "precoCentavos": 4500
                  },
                  {
                    "id": "degrade",
                    "nome": "Corte degradê",
                    "duracao": 45,
                    "precoCentavos": 5500
                  },
                  {
                    "id": "barba",
                    "nome": "Barba completa",
                    "duracao": 30,
                    "precoCentavos": 3500
                  },
                  {
                    "id": "combo",
                    "nome": "Corte + barba",
                    "duracao": 60,
                    "precoCentavos": 7500
                  }
                ],
                "intervalo": 30,
                "fechamento": "19:00",
                "demonstrativo": true,
                "profissionais": [
                  {
                    "id": "leo",
                    "nome": "Barbeiro 1"
                  },
                  {
                    "id": "rafa",
                    "nome": "Barbeiro 2"
                  }
                ]
              }
            }
          ]
        },
        {
          "id": "navalha-equipe",
          "estilo": {
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "corDeFundo": "#111110",
            "corDoTexto": "#e6ded1",
            "disposicao": "vitrine",
            "tipoDeFundo": "solido",
            "corDosTitulos": "#fff9ee"
          },
          "noMenu": true,
          "titulo": "A barbearia",
          "visivel": true,
          "componentes": [
            {
              "id": "navalha-equipe-titulo",
              "link": "",
              "tipo": "titulo",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "",
              "titulo": "MAIS QUE UM CORTE.",
              "exemplo": false
            },
            {
              "id": "navalha-foto",
              "link": "",
              "tipo": "texto",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "Ambiente conceitual de uma barbearia, criado exclusivamente para demonstrar os recursos do Prumo G3.",
              "titulo": "Um espaço dedicado ao seu estilo.",
              "exemplo": false
            },
            {
              "id": "navalha-equipe-texto",
              "link": "",
              "tipo": "texto",
              "itens": [],
              "midia": "",
              "preco": "",
              "texto": "",
              "titulo": "Segunda a sábado, das 9h às 19h. Selecione um profissional fictício na agenda de exemplo.",
              "exemplo": false
            }
          ]
        },
        {
          "id": "navalha-faq",
          "estilo": {
            "corDoCard": "#201e1b",
            "corDaBorda": "#554b3e",
            "corDeFundo": "#111110",
            "corDoTexto": "#e6ded1",
            "disposicao": "vitrine",
            "tipoDeFundo": "solido",
            "corDosTitulos": "#fff9ee"
          },
          "noMenu": true,
          "titulo": "Informações",
          "visivel": true,
          "componentes": [
            {
              "id": "navalha-perguntas",
              "link": "",
              "tipo": "faq",
              "itens": [
                "Preciso reservar? | Escolha um horário disponível e simule a solicitação.",
                "Como recebo confirmação? | A demonstração exibe avisos no próprio site. Nenhuma mensagem automática é enviada.",
                "Posso cancelar? | Sim. Na demonstração o horário volta a ficar disponível.",
                "É uma barbearia real? | Não. Este é um exemplo do Prumo G3; valores, profissionais e horários são fictícios."
              ],
              "midia": "",
              "preco": "",
              "texto": "",
              "titulo": "Perguntas frequentes",
              "exemplo": false
            }
          ]
        }
      ],
      "titulo": "Início",
      "inicial": true
    }
  ],
  "segmento": "Barbearia",
  "aparencia": {
    "fonte": "helvetica",
    "sombra": "nenhuma",
    "paralaxe": false,
    "corDoCard": "#201e1b",
    "corDoLink": "#e1bf8a",
    "flutuacao": false,
    "movimento": "suave",
    "composicao": "minimalista",
    "corDaBorda": "#554b3e",
    "corDeFundo": "#111110",
    "corDoBotao": "#d4a578",
    "corDoTexto": "#e6ded1",
    "espacamento": 28,
    "raioDaBorda": 4,
    "tipoDeFundo": "solido",
    "fimDoDegrade": "#e9edf0",
    "sobreposicao": "uniforme",
    "ajusteDoFundo": "cobrir",
    "colunasTablet": 2,
    "corDeDestaque": "#d4a578",
    "corDosTitulos": "#fff9ee",
    "corSobreposta": "#000000",
    "imagemDeFundo": "",
    "larguraMaxima": 1440,
    "colunasCelular": 1,
    "efeitoAoPassar": "elevar",
    "posicaoDoFundo": "centro",
    "anguloDoDegrade": 135,
    "estruturaDoSite": "padrao",
    "fonteDosTitulos": "condensada",
    "inicioDoDegrade": "#ffffff",
    "larguraDaPagina": "total",
    "animacaoDeEntrada": "nenhuma",
    "colunasComputador": 3,
    "duracaoDaAnimacao": 600,
    "opacidadeSobreposta": 0,
    "varianteDoCabecalho": "solido",
    "corFinalDaSobreposicao": "#000000",
    "intensidadeDoMovimento": 50
  }
}

export const criarSiteBarbeariaDemo = (): WebsiteDocument => structuredClone(modelo)
