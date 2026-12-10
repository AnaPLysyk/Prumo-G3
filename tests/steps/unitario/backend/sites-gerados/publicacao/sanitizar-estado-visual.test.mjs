import assert from 'node:assert/strict'
import { test } from 'node:test'

const { sanitizarHtml, sanitizarEstilo, sanitizarEstadoVisual } = await import(
  '../../../../../../backend/sites-gerados/publicacao/sanitizar-estado-visual.ts'
)

// Dado um HTML malicioso, quando sanitizado, então não sobra tag, atributo ou protocolo executável.
const ataques = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '<svg onload=alert(1)>',
  '<svg><script>alert(1)</script></svg>',
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<a href="javascript:alert(1)">clique</a>',
  '<a href="JaVaScRiPt:alert(1)">clique</a>',
  '<a href="  javascript:alert(1)">clique</a>',
  '<a href="java&#x73;cript:alert(1)">clique</a>',
  '<a href="&#106;avascript:alert(1)">clique</a>',
  '<a href="data:text/html,<script>alert(1)</script>">clique</a>',
  '<a href=javascript:alert(1)>clique</a>',
  '<p onclick="alert(1)">texto</p>',
  '<p style="background:url(javascript:alert(1))">texto</p>',
  '<<script>script>alert(1)<</script>/script>',
  '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
  '<math><mi xlink:href="javascript:alert(1)">x</mi></math>',
  '<form action="https://mau.example"><input name=senha></form>',
  '<p id="portfolioLock">texto</p>',
  '<body onload=alert(1)>',
  '<img src="x"\nonerror="alert(1)">',
]

test('HTML malicioso perde tags, atributos e protocolos executáveis', () => {
  for (const ataque of ataques) {
    const limpo = sanitizarHtml(ataque)
    assert.doesNotMatch(limpo, /<\s*(script|img|svg|iframe|form|input|math|body|noscript)/i, `tag perigosa em: ${ataque}`)
    assert.doesNotMatch(limpo, /\son\w+\s*=/i, `manipulador de evento em: ${ataque}`)
    assert.doesNotMatch(limpo, /href\s*=\s*["']?\s*(javascript|data|vbscript):/i, `link executável em: ${ataque}`)
    assert.doesNotMatch(limpo, /\bid\s*=/i, `id permitido em: ${ataque}`)
    assert.doesNotMatch(limpo, /url\s*\(/i, `url() em: ${ataque}`)
  }
})

test('texto formatado de verdade continua funcionando', () => {
  const limpo = sanitizarHtml(
    '<p class="destaque">Olá, <strong>mundo</strong>! <a href="https://exemplo.com/x?a=1&b=2" target="_blank">site</a><br></p>',
  )
  assert.match(limpo, /<p class="destaque">/)
  assert.match(limpo, /<strong>mundo<\/strong>/)
  assert.match(limpo, /<a href="https:\/\/exemplo\.com\/x\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">site<\/a>/)
  assert.match(limpo, /<br>/)
})

test('só os ids dos campos de contato do editor são mantidos', () => {
  assert.equal(
    sanitizarHtml('<span id="portfolioWhatsappTextV90">51 9</span>'),
    '<span id="portfolioWhatsappTextV90">51 9</span>',
  )
  assert.equal(sanitizarHtml('<span id="portfolioLock">x</span>'), '<span>x</span>')
  assert.equal(sanitizarHtml('<span id="editorStudio">x</span>'), '<span>x</span>')
})

test('texto solto com sinais de menor e maior vira texto, não tag', () => {
  assert.equal(sanitizarHtml('1 < 2 e 3 > 2'), '1 &lt; 2 e 3 &gt; 2')
})

test('estilo mantém o que o editor usa e remove o que sobrepõe a página ou carrega recurso externo', () => {
  assert.equal(
    sanitizarEstilo('font-size: 22px; color: #ff0000; text-align: center; --text-user-size-v199: 22px'),
    'font-size: 22px; color: #ff0000; text-align: center; --text-user-size-v199: 22px',
  )
  assert.equal(sanitizarEstilo('position: fixed; top: 0; left: 0; z-index: 99999'), 'top: 0; left: 0')
  assert.equal(sanitizarEstilo('position: relative; left: 4px'), 'position: relative; left: 4px')
  assert.equal(sanitizarEstilo('background-image: url(https://mau.example/x.png)'), '')
  assert.equal(sanitizarEstilo('color: red; width: expression(alert(1))'), 'color: red')
  assert.equal(sanitizarEstilo('color: javascript:alert(1)'), '')
})

test('estado do editor: campos, links e foto são limpos e o resto é preservado', () => {
  const estado = sanitizarEstadoVisual({
    ana_portfolio_editor_v106: JSON.stringify({
      tipo: 'cardapio',
      accent: '#6bd7bd',
      fields: [
        { key: 'sobre:h2:1', html: 'Olá <img src=x onerror=alert(1)><b>mundo</b>', style: 'color: red; position: fixed' },
      ],
      links: { github: 'javascript:alert(1)', linkedin: 'https://linkedin.com/in/ana' },
      identity: { name: 'Ana', photo: 'javascript:alert(1)' },
    }),
    ana_portfolio_custom_builder_v156:
      '<div class="custom-row-v156"><p onclick="x()">oi</p><script>alert(1)</script></div>',
    ana_portfolio_appearance_v178: '{"accent":"#123456"}',
  })

  const editor = JSON.parse(estado.ana_portfolio_editor_v106)
  assert.equal(editor.fields[0].html, 'Olá <b>mundo</b>')
  assert.equal(editor.fields[0].style, 'color: red')
  assert.equal(editor.links.github, '')
  assert.equal(editor.links.linkedin, 'https://linkedin.com/in/ana')
  assert.equal(editor.identity.photo, '')
  assert.equal(editor.tipo, 'cardapio')
  assert.equal(editor.accent, '#6bd7bd')
  assert.equal(estado.ana_portfolio_custom_builder_v156, '<div class="custom-row-v156"><p>oi</p></div>')
  assert.equal(estado.ana_portfolio_appearance_v178, '{"accent":"#123456"}')
})

test('sem estado visual, devolve o mesmo valor', () => {
  assert.equal(sanitizarEstadoVisual(undefined), undefined)
})
