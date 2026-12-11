import PainelDaEquipe from './PainelDaEquipe'
import { MODULOS_DO_PROTOTIPO, type ModuloDoPrototipo } from '../../../sites-gerados/componentes/incorporar/configuracao-do-prototipo'

// Ajustes do "Protótipo incorporado", cada um no seu lugar: o que o site diz (Conteúdo), como funciona e as regras
// (Desempenho) e as cores e a fonte (aba Aparência do próprio editor). Tudo grava nas linhas "chave | valor" do componente.
const IDENTIDADE: Array<{ chave: string; rotulo: string; dica?: string }> = [
  { chave: 'nome', rotulo: 'Nome' }, { chave: 'slogan', rotulo: 'Frase de apresentação' }, { chave: 'desde', rotulo: 'Desde (ano)' },
  { chave: 'endereco', rotulo: 'Rua e número' }, { chave: 'bairro', rotulo: 'Bairro e cidade' }, { chave: 'cep', rotulo: 'CEP' },
  { chave: 'telefone', rotulo: 'Telefone / WhatsApp' }, { chave: 'horario', rotulo: 'Horário de funcionamento' },
  { chave: 'instagram', rotulo: 'Instagram', dica: '@usuario' }, { chave: 'facebook', rotulo: 'Facebook' }, { chave: 'tiktok', rotulo: 'TikTok' }, { chave: 'site', rotulo: 'Site' },
  { chave: 'comodidades', rotulo: 'Comodidades', dica: 'separe por vírgula' }, { chave: 'pagamento', rotulo: 'Formas de pagamento', dica: 'separe por vírgula' },
]
const MODULOS: Record<ModuloDoPrototipo, string> = {
  agenda: 'Agendamento online', instant: 'Encaixe “agora”', equipe: 'Equipe e profissionais', fidelidade: 'Cartão fidelidade',
  descontos: 'Descontos e cupons', campanhas: 'Campanhas', whatsapp: 'Mensagens no WhatsApp', avisos: 'Avisos aos clientes', anuncio: 'Anúncio de entrada (só no site publicado)', avaliacoes: 'Avaliações dos clientes',
}
const REGRAS: Array<{ chave: string; rotulo: string; unidade: string; min: number; max: number }> = [
  { chave: 'regra.prazo-profissional', rotulo: 'Prazo para o profissional responder', unidade: 'min', min: 1, max: 240 },
  { chave: 'regra.prazo-cliente', rotulo: 'Prazo para o cliente confirmar', unidade: 'min', min: 1, max: 240 },
  { chave: 'regra.limite-global', rotulo: 'Limite total do encaixe', unidade: 'min', min: 5, max: 600 },
  { chave: 'regra.fidelidade-a-cada', rotulo: 'Fidelidade: a cada quantos cortes', unidade: 'cortes', min: 2, max: 20 },
  { chave: 'regra.fidelidade-validade', rotulo: 'Fidelidade: validade do cartão', unidade: 'dias', min: 30, max: 730 },
]

const ehProfissional = (linha: string) => linha.includes('|') && linha.slice(0, linha.indexOf('|')).trim().toLowerCase() === 'profissional'
const lerValor = (itens: readonly string[], chave: string) => {
  const linha = itens.find((item) => item.slice(0, Math.max(item.indexOf('|'), 0)).trim().toLowerCase() === chave && item.includes('|'))
  return linha ? linha.slice(linha.indexOf('|') + 1).trim() : ''
}
// Vazio apaga a linha (nunca grava "chave | " vazia, que apagaria o dado do protótipo); o resto troca ou acrescenta.
function gravar(itens: readonly string[], chave: string, valor: string): string[] {
  const resto = itens.filter((item) => !(item.includes('|') && item.slice(0, item.indexOf('|')).trim().toLowerCase() === chave))
  const limpo = valor.replace(/[\r\n|]+/g, ' ').trim()
  return limpo ? [...resto, `${chave} | ${limpo}`] : [...resto]
}

export default function PainelDoPrototipo({ itens, aoMudar, aoAbrirAparencia, aoErrar }: { itens: readonly string[]; aoMudar: (itens: string[]) => void; aoAbrirAparencia?: () => void; aoErrar?: (mensagem: string) => void }) {
  const pessoas = itens.filter(ehProfissional).map((linha) => linha.slice(linha.indexOf('|') + 1).trim())
  const mudarEquipe = (linhas: string[]) => aoMudar([...itens.filter((linha) => !ehProfissional(linha)), ...linhas.map((linha) => `profissional | ${linha}`)])
  const definir = (chave: string, valor: string) => aoMudar(gravar(itens, chave, valor))
  return (
    <div className="prototipo-painel">
      <details className="detalhes" open>
        <summary>Conteúdo do site</summary>
        {IDENTIDADE.map(({ chave, rotulo, dica }) => (
          <label key={chave} className="campo">{rotulo}
            <input type="text" maxLength={200} placeholder={dica} value={lerValor(itens, chave)} onChange={(evento) => definir(chave, evento.target.value)} />
          </label>
        ))}
      </details>
      <details className="detalhes" open>
        <summary>Equipe e agenda</summary>
        <PainelDaEquipe itens={pessoas} aoMudar={mudarEquipe} aoErrar={aoErrar ?? (() => undefined)} />
      </details>
      <details className="detalhes" open>
        <summary>Desempenho: o que fica ligado e as regras</summary>
        <fieldset className="prototipo-painel__modulos"><legend>Módulos do site</legend>
          {MODULOS_DO_PROTOTIPO.map((modulo) => {
            const valor = lerValor(itens, `modulo.${modulo}`)
            return (
              <label key={modulo} className="marcar">
                <input type="checkbox" checked={valor === '' ? true : /^(sim|ativo|ligado|true|1)$/i.test(valor)} onChange={(evento) => definir(`modulo.${modulo}`, evento.target.checked ? 'sim' : 'nao')} /> {MODULOS[modulo]}
              </label>
            )
          })}
        </fieldset>
        {REGRAS.map(({ chave, rotulo, unidade, min, max }) => (
          <label key={chave} className="campo">{rotulo} ({unidade})
            <input type="number" inputMode="numeric" min={min} max={max} step={1} value={lerValor(itens, chave)}
              onChange={(evento) => { const n = Number(evento.target.value); definir(chave, evento.target.value === '' ? '' : Number.isFinite(n) ? String(Math.min(max, Math.max(min, Math.round(n)))) : '') }} />
          </label>
        ))}
        <label className="campo">Fidelidade: prêmio
          <input type="text" maxLength={40} value={lerValor(itens, 'regra.fidelidade-premio')} onChange={(evento) => definir('regra.fidelidade-premio', evento.target.value)} />
        </label>
      </details>
      <details className="detalhes">
        <summary>Aparência</summary>
        <p className="dica">Cores, fundo e fonte do protótipo seguem a aba Aparência do site.</p>
        {aoAbrirAparencia && <button type="button" className="composicao-acao" onClick={aoAbrirAparencia}>Abrir Aparência</button>}
      </details>
    </div>
  )
}
