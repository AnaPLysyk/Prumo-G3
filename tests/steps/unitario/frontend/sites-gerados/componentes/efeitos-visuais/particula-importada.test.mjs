import assert from 'node:assert/strict'
import test from 'node:test'
import { bloqueioDoSvg, TIPOS_DE_PARTICULA } from '../../../../../../../frontend/plataforma/editor/ferramentas/importar-particula.ts'

// O SVG é texto que o navegador desenha. Enquanto for só desenho, entra;
// a partir do momento que tem script, evento ou coisa de fora, é rejeitado antes de tocar no DOM.
const DESENHO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2l3 7h-6z" fill="#fff"/></svg>'

test('svg de desenho puro é aceito', () => {
  assert.equal(bloqueioDoSvg(DESENHO), null)
  assert.equal(bloqueioDoSvg('<svg xmlns="http://www.w3.org/2000/svg"><circle cx="4" cy="4" r="3"/></svg>'), null)
})

const rejeitados = [
  ['script', '<svg><script>alert(1)</script></svg>'],
  ['script com espaço', '<svg> <script href="#x">x</script> </svg>'],
  ['evento onload', '<svg onload="alert(1)"><circle r="2"/></svg>'],
  ['evento onclick em filho', '<svg><circle r="2" onClick="alert(1)"/></svg>'],
  ['external href', '<svg><a href="https://exemplo.com"><rect/></a></svg>'],
  ['xlink:href externo', '<svg><use xlink:href="https://exemplo.com/o.svg#x"/></svg>'],
  ['imagem embutida', '<svg><image href="data:image/png;base64,AAA"/></svg>'],
  ['foreignObject', '<svg><foreignObject><div xmlns="http://www.w3.org/1999/xhtml">oi</div></foreignObject></svg>'],
  ['iframe', '<svg><iframe src="https://exemplo.com"/></svg>'],
  ['doctype', '<!DOCTYPE svg [<!ENTITY x SYSTEM "http://exemplo.com/x.dtd">]><svg xmlns="http://www.w3.org/2000/svg"><text>&x;</text></svg>'],
  ['entity', '<svg><!ENTITY x "y"><text>&x;</text></svg>'],
  ['css @import', '<svg><style>@import url(https://exemplo.com/a.css);</style></svg>'],
  ['css url externo', '<svg><style>path{fill:url(https://exemplo.com/a.png)}</style></svg>'],
  ['javascript:', '<svg><a href="javascript:alert(1)">x</a></svg>'],
]

for (const [nome, svg] of rejeitados) {
  test(`svg com ${nome} é recusado`, () => {
    assert.match(String(bloqueioDoSvg(svg)), /código ou referência externa/)
  })
}

test('arquivo que não é svg cai como desenho inválido', () => {
  assert.match(String(bloqueioDoSvg('<html><body>oi</body></html>')), /não é um desenho válido/)
  assert.equal(bloqueioDoSvg(''), 'Este SVG não é um desenho válido.')
})

test('a referência interna (#id) continua permitida', () => {
  assert.equal(bloqueioDoSvg('<svg><defs><linearGradient id="g"><stop/></linearGradient></defs><path fill="url(#g)"/></svg>'), null)
})

test('o editor oferece png, webp, svg e jpeg', () => {
  assert.deepEqual([...TIPOS_DE_PARTICULA], ['image/png', 'image/webp', 'image/svg+xml', 'image/jpeg'])
})
