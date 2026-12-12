import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { caixaDoQuadro, escalaDoQuadro } from '../ferramentas/escala-do-quadro'

export type CategoriaDispositivo = 'computador' | 'tablet' | 'celular'
export interface PerfilDispositivo { id: string; nome: string; largura: number; altura: number }
export const PERFIS: Record<CategoriaDispositivo, PerfilDispositivo[]> = {
  celular: [
    { id: 'cel-360', nome: 'Android compacto', largura: 360, altura: 800 },
    { id: 'cel-390', nome: 'iPhone 13 / 14', largura: 390, altura: 844 },
    { id: 'cel-412', nome: 'Android amplo', largura: 412, altura: 915 },
    { id: 'cel-430', nome: 'iPhone 15 Pro Max', largura: 430, altura: 932 },
    { id: 'cel-320', nome: 'iPhone SE', largura: 375, altura: 667 },
  ],
  tablet: [
    { id: 'tab-768', nome: 'iPad 9,7″', largura: 768, altura: 1024 },
    { id: 'tab-820', nome: 'iPad Air', largura: 820, altura: 1180 },
    { id: 'tab-1024', nome: 'iPad Pro 12,9″', largura: 1024, altura: 1366 },
  ],
  computador: [
    { id: 'pc-1280', nome: 'Notebook compacto', largura: 1280, altura: 800 },
    { id: 'pc-1366', nome: 'Notebook HD', largura: 1366, altura: 768 },
    { id: 'pc-1440', nome: 'Notebook amplo', largura: 1440, altura: 900 },
    { id: 'pc-1920', nome: 'Desktop Full HD', largura: 1920, altura: 1080 },
  ],
}

// O iframe tem viewport real. A escala altera apenas a apresentação na área do editor,
// não as media queries, unidades vw/vh ou o layout calculado dentro do quadro. Ela preenche
// o eixo que couber, inclusive passando de 1, para não sobrar faixa vazia embaixo do site.
export function EmuladorDeDispositivos({ perfil, moldura, children }: {
  perfil: PerfilDispositivo
  moldura: RefObject<HTMLDivElement | null>
  children: ReactNode
}) {
  const area = useRef<HTMLDivElement>(null)
  const quadro = useRef<HTMLIFrameElement>(null)
  const [destino, setDestino] = useState<HTMLDivElement | null>(null)
  const [escala, setEscala] = useState(1)
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const medir = () => setEscala(escalaDoQuadro(el.clientWidth, el.clientHeight, perfil.largura, perfil.altura))
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(el)
    return () => obs.disconnect()
  }, [perfil.largura, perfil.altura])
  function preparar() {
    const doc = quadro.current?.contentDocument
    if (!doc || doc.getElementById('prumo-emulador-conteudo')) return
    doc.documentElement.lang = 'pt-BR'
    // Mesmas folhas de estilo do renderizador, inclusive em build de produção.
    for (const folha of document.head.querySelectorAll('style, link[rel="stylesheet"]')) doc.head.appendChild(folha.cloneNode(true))
    const estilo = doc.createElement('style')
    // Mantém a mesma largura útil da publicação, inclusive com barras de rolagem clássicas (Windows).
    estilo.textContent = 'html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#fff}#prumo-emulador-conteudo{height:100%;width:100%;overflow:auto;scrollbar-width:auto}'
    doc.head.append(estilo)
    const raiz = doc.createElement('div')
    raiz.id = 'prumo-emulador-conteudo'
    doc.body.append(raiz)
    moldura.current = raiz
    setDestino(raiz)
  }
  useLayoutEffect(() => {
    if (destino) moldura.current = destino
    return () => { if (moldura.current === destino) moldura.current = null }
  }, [destino, moldura])
  return <div className="site-editor__emulador" ref={area}>
    <div className="site-editor__emulador-superficie" style={caixaDoQuadro(escala, perfil.largura, perfil.altura)}>
      <iframe ref={quadro} title="Prévia responsiva do site" srcDoc="<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'></head><body></body></html>" onLoad={preparar} style={{ width: perfil.largura, height: perfil.altura, transform: `scale(${escala})` }} />
    </div>
    {destino && createPortal(children, destino)}
  </div>
}
