# Gunzel Barber: protótipo v36 × site publicado

Levantado em 10/12/2026 lendo o próprio protótipo (tela "Editor · componentes e configuração", `SECN`, `MODS`, `CFGT`, `OWNNAV`, `BARNAV`) e o código da plataforma na `dev`.

Em 10/12/2026, o rascunho do site chamado **Gunzel Barber · Protótipo v36** deixou de usar o protótipo inteiro dentro de um iframe. A semeadura converte automaticamente a versão que ainda contém somente esse iframe para o documento nativo da Gunzel, preservando o endereço e o snapshot que já está publicado. A versão pública só muda quando a dona aciona a publicação no editor. A abertura em quebra-cabeça, textos, serviços, equipe, galerias, agenda, endereço e contatos passam a ser componentes selecionáveis em Conteúdo e Aparência. Se a pessoa já acrescentou componentes próprios, a semeadura não sobrescreve o trabalho. O HTML estático continua apenas como referência visual e demonstração dos módulos ainda não reproduzidos pela plataforma.

Em 11/12/2026, a coleção passou a usar quatro Reels diferentes do perfil público oficial da Gunzel no Instagram, com origem registrada no catálogo. O arquivo é a identidade estável de cada posição: uma troca atualiza o Reel em vez de acumular a versão anterior. A semeadura atualiza somente a galeria padrão antiga; uma galeria personalizada no editor é preservada.

Regra do pedido: tudo o que está no protótipo deve ser editável.

- **Conteúdo**: cada card/componente do site e seus textos, fotos, links e itens.
- **Aparência**: cores, tipografia, composição, botões, animação, fundo.
- **Desempenho**: o que é medido por componente (exibição, clique, WhatsApp, vídeo) e as configurações operacionais do módulo.

Legenda de estado: **Pronto** (igual ao protótipo e editável), **Parcial** (existe, mas diferente ou incompleto), **Falta** (não existe como componente).

## 1. Site público do cliente

| # | No protótipo | Conteúdo | Aparência | Desempenho | Estado |
|---|---|---|---|---|---|
| 1 | Abertura: quebra-cabeça de fotos do Instagram, vídeo em tela cheia ou cena 3D (navalha, poste, feixe, partículas) | galeria `quebra-cabeca` com fotos da coleção; tipos `video` e `cena-3d` também existem | fontes, hero, fundo | exibição e tempo de vídeo | **Parcial** (a abertura nativa usa o quebra-cabeça; faltam as alternativas selecionáveis de vídeo e cena 3D) |
| 2 | Serviços e preços: 23 serviços, filtro por categoria (Todos, Cortes, Combos, Barba e acabamento, Coloração) | `tabela` com os 23 serviços, em quatro tabelas | sim | exibição | **Parcial** (sem filtro por categoria) |
| 3 | Galeria de cortes (até 8 fotos) | `galeria` usa as fotos da coleção da Gunzel | sim | clique | **Pronto** |
| 4 | Equipe: Gustavo, Jonathan, Yuri | `equipe` com nome, função e fotos da coleção | sim | clique | **Pronto** |
| 5 | Carteira de fidelidade: acesso por código, prêmio, confete | não existe tipo | não | não | **Falta** |
| 6 | Redes sociais e QR Codes (Instagram só "Seguir", TikTok, Facebook, QR do site e do WhatsApp) | `link` "Seguir" feito; TikTok, Facebook e QR não | sim | clique | **Parcial** |
| 7 | Local e informações: endereço, mapa, horário, comodidades, formas e bandeiras de pagamento, "desde" | `mapa`, `lista`, `contato` | sim | clique no mapa e no WhatsApp | **Parcial** (bandeiras de pagamento e "desde" faltam) |
| 8 | Agendamento (gaveta com serviço → profissional → data/hora → confirmação) | `formulario` com `agendamento` | sim | solicitações | **Pronto como demonstração** (grava só no navegador) |
| 9 | Atender agora (encaixe imediato, aceite do barbeiro) | `EncaixeDemo` dentro da agenda | sim | solicitações | **Pronto como demonstração** |
| 10 | Avaliações ligadas ao agendamento confirmado | não existe | não | não | **Falta** |
| 11 | Avisos / comunicados (banner temporário) e cupons | não existe | não | não | **Falta** |
| 12 | "Toque nos quadradinhos": vídeos com som e ícones de story | galeria com quatro Reels distintos do Instagram oficial | galeria editável | vídeo | **Parcial** (os Reels existem; faltam a interação em quadradinhos e os ícones de story) |
| 13 | Cabeçalho do protótipo (setas, menu de celular) | n/a | variantes de cabeçalho existem | n/a | **Parcial** |
| 14 | Fonte gótica Pirata One | n/a | opção "Gótica (Pirata One)" | n/a | **Pronto** (commit `318c8fe`) |

## 2. Configurações do dono no protótipo (aba "Site", "Turnos", "Acesso e link", "Regras")

| Campo do protótipo | Onde fica na plataforma | Estado |
|---|---|---|
| Nome, slogan, "desde" | títulos e textos do hero | **Parcial** ("desde" só no texto) |
| Capa (quebra-cabeça / vídeo) | Conteúdo, galeria de abertura | **Parcial** (quebra-cabeça pronto; alternativa de vídeo ainda não configurável) |
| Endereço (2 linhas), CEP, telefone, horário | `mapa` e `contato` | **Pronto** |
| Instagram, TikTok, Facebook, link do site | `link` | **Parcial** (só Instagram "Seguir") |
| Comodidades ("Aqui tem"), observação de pagamento, formas e bandeiras | `lista` | **Parcial** |
| Turnos por profissional (manhã, tarde, noite) | `ConfigAgendamento` tem dias e horário únicos | **Falta** turnos por profissional |
| Acesso e link | endereço do site | **Pronto** |
| Regras do atender agora (prazo do profissional, do cliente, limite global) | Desempenho do módulo | **Falta** |
| Regra de fidelidade (a cada N, valor máximo, validade, prêmio) | Desempenho do módulo | **Falta** |

## 3. Módulos do protótipo (`MODS`) e estado no repositório

| Módulo | Libera | Estado na plataforma |
|---|---|---|
| Agenda e agendamento | Agenda e Atendimentos no Desempenho | Parcial: backend experimental, rotas fora da produção |
| Atendimento instantâneo | fila "agora" e regras de encaixe | Parcial: `fila.ts`, `EncaixeDemo.tsx` (demonstração) |
| Equipe | gestão de profissionais e aprovações | Parcial: tipo `equipe` sem cadastro único |
| Fidelidade | carteira no site | Falta |
| Descontos e cupons | promoções e cálculo no servidor | Falta |
| Campanhas | segmentos do CRM | Falta |
| WhatsApp | comunicação, fila e webhooks | Parcial: adaptador `whatsapp.ts` isolado, sem fila nem configuração privada |
| Comunicados | banners temporários | Falta |

## 4. Painéis operacionais do protótipo

- **Dono (13 áreas):** Visão geral, Agenda, Mensagens, Profissionais, Clientes, Avaliações, Atendimento agora, Fidelidade, Cupons, Campanhas, Comunicados, Configurações, Auditoria. Na plataforma existe só o Desempenho por site (exibição, clique, WhatsApp, FAQ, vídeo) e uma gestão de agenda demonstrativa.
- **Barbeiro (5 áreas):** Minha agenda, Pedidos agora, Resultados, Avaliações, Perfil e horários. Não existe na plataforma.

## 5. O que dá para fazer e em que ordem

1. **Aparência** (em andamento): fonte gótica (feito), cabeçalho e menu, "Aqui tem" e Pagamento em destaque, bandeiras de pagamento, TikTok/Facebook/QR.
2. **Fidelidade + avaliações** como componentes de Conteúdo, com regras e métricas em Desempenho.
3. **Galeria, vídeos, quebra-cabeça de abertura**: coleção e Reels oficiais integrados; falta oferecer vídeo/cena 3D como alternativas da abertura.
4. **Avisos e cupons**.
5. **Turnos por profissional e regras do atender agora** no módulo de agenda.
6. **Agenda real + WhatsApp real**: depende de fila, configuração privada, provedor e templates; decisão de provedor (Cloud API da Meta ou provedor autorizado) é do cliente.
7. **Painéis do dono e do barbeiro**: projeto à parte, depois dos módulos.

## 6. Dados que não existem e não serão inventados

Horário oficial da barbearia, descrição dos profissionais, comentários reais de clientes, TikTok e Facebook (só o Instagram é conhecido).
