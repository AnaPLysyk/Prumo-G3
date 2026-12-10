import type { FastifyInstance } from 'fastify'
import { registrarSchemasDoPortfolio } from './schemas-do-portfolio.js'
import { registrarSchemasDeAparencia } from './schemas-de-aparencia.js'
import { registrarSchemasDoAssistente } from './schemas-do-assistente.js'
import { registrarSchemasDoEstadoDoEditor } from './schemas-do-estado-do-editor.js'
import { registrarSchemasDeComponente } from './schemas-de-componente.js'
import { registrarSchemasDoDocumento } from './schemas-do-documento.js'

export { examples } from './campos-e-exemplos.js'

// Registra os schemas na mesma ordem de sempre; cada grupo mora no arquivo do seu assunto.
export const registerOpenApiSchemas = (app: FastifyInstance) => {
  app.addSchema({
    $id: 'ErrorResponse',
    type: 'object',
    description: 'Formato padrão de erro da API.',
    required: ['code', 'message'],
    properties: {
      code: { type: 'string', description: 'Código do erro.' },
      message: { type: 'string', description: 'Explicação do erro.' },
      details: {
        type: 'object',
        additionalProperties: true,
        description: 'Informações extras (opcional).',
      },
    },
  })

  registrarSchemasDoPortfolio(app)
  registrarSchemasDeAparencia(app)
  registrarSchemasDoAssistente(app)
  registrarSchemasDoEstadoDoEditor(app)
  registrarSchemasDeComponente(app)
  registrarSchemasDoDocumento(app)

  // PortfolioSnapshot e os corpos *Write do portfólio único saíram junto das rotas legadas:
  // a API real devolve o documento do site escolhido por ?endereco=, com `revisao` e `publicado`.
}
