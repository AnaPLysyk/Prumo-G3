// As três órbitas do Prumo, sem a esfera. Usadas pela marca (abaixo) e pelo ícone do Assistente no site publicado;
// o CSS de cada uso dá a `className` (inicio-orbitas na marca, orbitas-do-prumo no ícone).
export function OrbitasDoPrumo({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="57 -1.5 506 365" aria-hidden="true">
      <g transform="rotate(-5.73 310 181)">
        <ellipse className="trilha orbita-azul" cx="310" cy="181" rx="254.2" ry="61.54" />
        <ellipse className="arco arco-a orbita-azul" cx="310" cy="181" rx="254.2" ry="61.54" pathLength="100" />
        <ellipse className="arco arco-b orbita-branca" cx="310" cy="181" rx="254.2" ry="61.54" pathLength="100" />
        <ellipse className="arco arco-c orbita-vermelha" cx="310" cy="181" rx="254.2" ry="61.54" pathLength="100" />
        <circle className="eletron eletron-a orbita-azul" cx="0" cy="0" r="5" />
      </g>
      <g transform="rotate(-59.01 310 181)">
        <ellipse className="trilha orbita-branca" cx="310" cy="181" rx="204.6" ry="97.74" />
        <ellipse className="arco arco-b orbita-branca" cx="310" cy="181" rx="204.6" ry="97.74" pathLength="100" />
        <ellipse className="arco arco-c orbita-vermelha" cx="310" cy="181" rx="204.6" ry="97.74" pathLength="100" />
        <ellipse className="arco arco-a orbita-azul" cx="310" cy="181" rx="204.6" ry="97.74" pathLength="100" />
        <circle className="eletron eletron-b orbita-branca" cx="0" cy="0" r="5" />
      </g>
      <g transform="rotate(46.98 310 181)">
        <ellipse className="trilha orbita-azul" cx="310" cy="181" rx="226.3" ry="77.83" />
        <ellipse className="arco arco-c orbita-vermelha" cx="310" cy="181" rx="226.3" ry="77.83" pathLength="100" />
        <ellipse className="arco arco-a orbita-azul" cx="310" cy="181" rx="226.3" ry="77.83" pathLength="100" />
        <ellipse className="arco arco-b orbita-branca" cx="310" cy="181" rx="226.3" ry="77.83" pathLength="100" />
        <circle className="eletron eletron-c orbita-vermelha" cx="0" cy="0" r="5" />
      </g>
    </svg>
  )
}

// Esfera do Prumo com as três órbitas. É a mesma marca da tela inicial e do editor:
// o CSS está em identidade-visual.css (.inicio-orbita) e a variante pequena em .marca-prumo--compacta.
export default function MarcaPrumo({ compacta = false }: { compacta?: boolean }) {
  return (
    <div
      className={`inicio-orbita${compacta ? ' marca-prumo--compacta' : ''}`}
      role="img"
      aria-label="A esfera do Prumo cercada por três órbitas"
    >
      <OrbitasDoPrumo className="inicio-orbitas" />
      <span className="inicio-orbe">
        <img src="/portfolio-social.png" alt="" />
      </span>
    </div>
  )
}
