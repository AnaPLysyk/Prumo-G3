import type { ConfiguracaoInfraestrutura, PortfolioUsuario } from '../contratos.js'

// Peças pequenas usadas pelos dois repositórios (memória e PostgreSQL).
export const copiar = <T>(valor: T): T => structuredClone(valor)

export const configuracaoInicialDaInfraestrutura = (): ConfiguracaoInfraestrutura => ({
  itens: [
    { id: 'aplicacao', categoria: 'Aplicação', nome: 'Frontend e API', provedor: 'Render Web Service', descricao: 'O React e a API Fastify são entregues pelo mesmo serviço na homologação.' },
    { id: 'banco', categoria: 'Dados', nome: 'Banco de dados', provedor: 'Neon PostgreSQL', descricao: 'Persistência principal com migrations versionadas no repositório.' },
    { id: 'email', categoria: 'Comunicação', nome: 'E-mails transacionais', provedor: 'Brevo', descricao: 'Confirmação de conta, códigos de acesso e avisos do serviço.' },
    { id: 'codigo', categoria: 'Código', nome: 'Repositório e versões', provedor: 'GitHub', descricao: 'Código-fonte, histórico de mudanças e branches do projeto.' },
    { id: 'ci', categoria: 'Qualidade', nome: 'Integração contínua', provedor: 'GitHub Actions', descricao: 'Builds e testes automáticos antes da evolução dos ambientes.' },
    { id: 'pagamento', categoria: 'Comercial', nome: 'Pagamentos', provedor: 'Pix manual', descricao: 'A administradora confere o recebimento antes de ativar a assinatura.' },
  ],
  observacoes: 'Ambiente atual de homologação. Atualize este inventário quando algum provedor ou responsabilidade mudar.',
  atualizadoEm: new Date().toISOString(),
})


// Para o visitante e para a galeria, o "conteúdo" do site é a versão publicada, não o rascunho.
export function comVersaoPublicada(portfolio: PortfolioUsuario): PortfolioUsuario {
  const { conteudoPublicado, conteudo, ...resto } = portfolio
  return { ...resto, conteudo: copiar(conteudoPublicado ?? conteudo) }
}

// Instala os métodos de cada domínio na instância, mas deixa valer o que uma subclasse já redefiniu
// (por exemplo, um repositório de teste que sobrescreve `verificarSaude`).
export function instalarMetodos(instancia: object, metodos: object) {
  for (const [nome, metodo] of Object.entries(metodos)) {
    if (!(nome in instancia)) Object.defineProperty(instancia, nome, { value: metodo, writable: true, configurable: true, enumerable: true })
  }
}
