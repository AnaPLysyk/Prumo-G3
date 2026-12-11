// Rotas de SEO: sitemap.xml e robots.txt para sites publicados.
// Gerados dinamicamente com base na configuração de indexação do site.

import type { FastifyInstance } from 'fastify'
import type { RepositorioPlataforma } from '../../compartilhado/banco/contrato-do-repositorio.js'

export function registrarRotasSeo(app: FastifyInstance, repositorio: RepositorioPlataforma) {
  // --- Sitemap.xml ---
  app.get<{ Params: { endereco: string } }>('/:endereco/sitemap.xml', {
    schema: {
      tags: ['SEO'],
      summary: 'Sitemap XML de um site publicado',
      description: '🔓 Não exige login. Gera o sitemap XML do site com as URLs públicas, respeitando a configuração de indexação.',
      params: {
        type: 'object',
        required: ['endereco'],
        properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } },
      },
      response: { 200: { description: 'Sitemap XML.', type: 'string' } },
    },
  }, async (request, reply) => {
    const { endereco } = request.params
    const portfolio = await repositorio.buscarPortfolioPublicado(endereco)

    if (!portfolio) {
      return reply.code(404).type('application/xml; charset=utf-8').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>')
    }

    const indexacao = portfolio.conteudo?.website?.compartilhamento?.indexacao ?? 'index'
    if (indexacao === 'noindex') {
      // Site não indexável: sitemap vazio
      return reply.type('application/xml; charset=utf-8').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>')
    }

    const origem = `${request.protocol}://${request.hostname}`
    const urlBase = `${origem}/${endereco}`

    const urls = [
      { loc: urlBase, priority: '1.0', changefreq: 'weekly' },
    ]

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${u.loc}</loc>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>`

    return reply.type('application/xml; charset=utf-8').send(xml)
  })

  // --- Robots.txt ---
  app.get<{ Params: { endereco: string } }>('/:endereco/robots.txt', {
    schema: {
      tags: ['SEO'],
      summary: 'Robots.txt de um site publicado',
      description: '🔓 Não exige login. Gera o robots.txt do site, permitindo ou bloqueando crawlers conforme a configuração de indexação.',
      params: {
        type: 'object',
        required: ['endereco'],
        properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } },
      },
      response: { 200: { description: 'Robots.txt.', type: 'string' } },
    },
  }, async (request, reply) => {
    const { endereco } = request.params
    const portfolio = await repositorio.buscarPortfolioPublicado(endereco)

    if (!portfolio) {
      return reply.code(404).type('text/plain; charset=utf-8').send('User-agent: *\nDisallow: /\n')
    }

    const indexacao = portfolio.conteudo?.website?.compartilhamento?.indexacao ?? 'index'
    const origem = `${request.protocol}://${request.hostname}`
    const sitemapUrl = `${origem}/${endereco}/sitemap.xml`

    if (indexacao === 'noindex') {
      const robots = `User-agent: *
Disallow: /
Sitemap: ${sitemapUrl}`
      return reply.type('text/plain; charset=utf-8').send(robots)
    }

    const robots = `User-agent: *
Allow: /
Sitemap: ${sitemapUrl}`
    return reply.type('text/plain; charset=utf-8').send(robots)
  })
}
