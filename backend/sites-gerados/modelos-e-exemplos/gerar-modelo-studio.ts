// Executado com tsx; a API compilada não importa módulos do frontend.
import { writeFileSync } from 'node:fs'
import { criarSitePrumoG3 } from '../../../frontend/sites-gerados/modelos/modelo-prumo-g3.ts'
const documento = criarSitePrumoG3()
let contador = 0
for (const pagina of documento.paginas) {
  pagina.id = 'studio-pagina-' + (++contador)
  for (const secao of pagina.secoes) {
    const identificar = (componentes: typeof secao.componentes) => {
      for (const c of componentes) { c.id = 'studio-elemento-' + (++contador); if(c.filhos) identificar(c.filhos) }
    }
    identificar(secao.componentes)
  }
}
writeFileSync(new URL('./modelo-studio.json', import.meta.url), JSON.stringify(documento, null, 2) + '\n')
