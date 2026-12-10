'use strict';
/** Traduz estados do worker para indicadores de interface. */
const estadoOrb = (w) => (!w || !w.executando ? 'parado' : w.emExecucao ? 'executando' : 'ocioso');
const nivelWorker = (w) => (!w || !w.executando || !w.trava?.vivo ? 'falha' : w.pausado ? 'aviso' : 'ok');
const textoWorker = (w) => (!w || !w.executando || !w.trava?.vivo ? tr('Worker parado') : w.pausado ? tr('Agendamentos pausados') : w.emExecucao ? tr('Executando uma rotina') : tr('Worker ativo'));



/** Consulta eventos do worker sem fechar modais nem perder edições. */
// ---- Aviso de eventos (entrega direta do processo principal + consulta periódica de recuperação) ----
// Os dois caminhos lêem a mesma fila do processo principal, no mesmo número de entrega, e chegam nesta única
// função: `prumo:aviso` adianta, o poll de 3 s alcança quem abriu a janela depois ou perdeu uma entrega. Não há
// segunda fonte de estado aqui — o que esta função apresenta sempre existiu no arquivo ou na fila.
// Duas superfícies seguram o redesenho. A primeira é o modal (<dialog>), que adia para o próprio 'close'.
// A segunda é a tela que se declara em edição com data-edicao-em-curso: o editor de fluxo de agentes é uma
// <section> que substitui o calendário (tela-agendamentos.js), não é modal, e o poll de 3 s redesenhava
// #conteudo por cima dela. Medido duas vezes no Prumo QA Homologação instalado (16/11/2026, 10h05 e 10h14): com
// qualquer rotina terminando nesse intervalo, o formulário saía do DOM com os valores já digitados e sem aviso.
// Aqui não há que adiar para um evento 'close': toda saída do editor ("Voltar ao calendário" e Salvar) já chama
// recarregar(), então a lista se atualiza quando a pessoa sai. NAVEGAR não passa por aqui — é navegação pedida
// pela pessoa (bandeja), e recusá-la deixaria um botão sem efeito.
function superficieDeEdicao() { return document.querySelector('[data-edicao-em-curso]'); }
function recarregarSemFecharModal() {
  const aba = estado.aba; const aberto = document.querySelector('dialog[open]');
  if (superficieDeEdicao()) return;
  if (!aberto) { mostrar(aba); return; }
  if (aberto.dataset.recarregarAoFechar) return; aberto.dataset.recarregarAoFechar = '1';
  aberto.addEventListener('close', () => { delete aberto.dataset.recarregarAoFechar; if (estado.aba !== aba || superficieDeEdicao()) return; void mostrar(aba); }, { once: true });
}
// A fila do processo principal tem número crescente e teto de 100 recados. Lembrar 400 números é sempre mais que a
// fila: um recado nunca se repete por causa desta guarda, e ela nunca esconde um recado ainda em fila.
const avisosTratados = new Set();
/** Um recado, tratado uma vez, seja qual for o caminho que o trouxe. */
async function tratarAviso(e) {
  if (!e || typeof e !== 'object') return;
  if (Number.isFinite(e.n)) { if (avisosTratados.has(e.n)) return; avisosTratados.add(e.n); if (avisosTratados.size > 400) avisosTratados.clear(); }
  // Avanço de orquestração é estado do Painel de atividades, não novidade da pessoa: não redesenha tela, não toca som.
  if (e.tipo === 'ORQUESTRACAO_AVANCO') { window.PrumoPainelAoVivo?.(e); return; }
  if (e.tipo === 'NAVEGAR') { if (e.destino === 'atualizacoes') { estado.ajudaAlvo = 'atualizacoes'; void mostrar('ajuda'); } else void mostrar(e.destino); return; }
  // Link de convite: cai em Conversas com a caixa do convite aberta. O recado traz só o id — quem confere a conta é o backend.
  if (e.tipo === 'CONVITE_PELO_LINK') { window.PrumoConversas?.conviteDoLink?.(e.conviteId); void mostrar('conversas'); return; }
  if (e.tipo === 'ATUALIZACAO_DISPONIVEL') { await atualizarSino(); avisar(e.titulo + '. ' + e.detalhe); if (e.tocarSom) tocarSom(); return; }
  const erro = ['EXECUCAO_FALHOU', 'EXECUCAO_BLOQUEADA', 'PUBLICACAO_JIRA_FALHOU', 'WORKER_INTERROMPIDO'].includes(e.tipo);
  // O som e o aviso de cada assunto agora vêm da central de notificações; aqui só a falha precisa de destaque imediato.
  // O aviso fala a língua da pessoa: o evento chega com status, código e motivo (isso é histórico da rotina) e vira
  // o que aconteceu + o que fazer. Sem a rotina no título, "BLOCKED: HUMAN_APPROVAL_REQUIRED" não diz nada.
  if (erro) avisar(falaDaFalha({ tipo: e.tipo, detalhe: e.detalhe, nome: e.rotinaId ? e.titulo : '' }), true);
  if (['agenda', 'inicio'].includes(estado.aba) || (estado.aba === 'testes' && estado.sub?.testes === 'runs')) setTimeout(recarregarSemFecharModal, 300);
}
function receberAvisoDaJanela(a) { tratarAviso(a).catch(() => { /* a janela pode estar fechando */ }); }
async function consultarEventos() {
  try {
    const r = await api.workerEventos(estado.ultimoEvento || 0); if (!r.ok) return;
    for (const e of r.data.eventos) await tratarAviso(e);
    estado.ultimoEvento = Math.max(estado.ultimoEvento || 0, r.data.ultimo);
    await atualizarWorker();
  } catch { /* a janela pode estar fechando */ }
}
async function iniciarAgenda() {
  const brand = document.querySelector('.marca img'); if (brand) brand.replaceWith(qc.orb(30, 'ocioso'));
  const p = await chamar(api.preferencias); if (p) { estado.prefs = p.preferencias; aplicarTema(p.preferencias.tema); PrumoI18n.definir(p.preferencias.idioma); document.documentElement.lang = p.preferencias.idioma; }
  // Antes da primeira consulta: o que a fila já tem vem pelo poll, o que vier depois chega na hora.
  api.aoAviso?.(receberAvisoDaJanela);
  montarControles(); PrumoI18n.traduzirDocumento(); await atualizarWorker(); await consultarEventos();
  setInterval(consultarEventos, 3000);
}
