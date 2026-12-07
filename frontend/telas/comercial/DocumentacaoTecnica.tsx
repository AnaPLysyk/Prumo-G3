import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {buscarDocumentacaoCodigo} from '../assinatura/assinatura'

interface Simbolo {nome:string;pai:string;classe:string;linha:number;fim:number;parametros:string[];membros:string[];chamadas:string[];exportado:boolean}
export interface ArquivoDocumentado {caminho:string;grupo:string;linhas:number;tipo:string;simbolos:Simbolo[];dependencias:string[];rotas:string[];tabelas:string[];operacoes:string[];casos:number[];regras:number}
type Capitulo={titulo:string;texto:string;passos:Array<[string,string]>;arquivos:string[]}
const capitulos:Capitulo[]=[
 {titulo:'01 · Inicialização e arquitetura',texto:'O Prumo G3 é uma plataforma web multiusuário de criação e publicação de sites. Pense em quatro responsabilidades: interface (React e TypeScript), servidor (Node.js e Fastify), persistência (PostgreSQL no Neon) e operação (GitHub Actions e Render). O frontend e a API são compilados separadamente e entregues pelo mesmo serviço web Render, em cada ambiente. O navegador não se conecta diretamente ao banco.',passos:[
 ['Entrada do navegador','main.tsx monta o React. App.tsx decide entre a interface autenticada e a leitura pública. Vite compila os módulos e os estilos. O site público e o editor compartilham o renderizador.'],
 ['Entrada do servidor','servidor.ts inicia o processo HTTP; aplicacao.ts contém buildApp, que cria o Fastify, configura CORS, JWT, Swagger, tratamento de erros, dependências e registros das rotas.'],
 ['Composição de dependências','buildApp aceita um repositório e opções controladas para testes. O código de negócio recebe a dependência de persistência; não deve criar conexão independente em cada controlador.'],
 ['Fronteiras','O cliente envia JSON por HTTPS à API REST. O servidor valida o contrato e a sessão. O banco mantém o estado persistente. O navegador não deve ter acesso à conexão SQL ou aos segredos.'],
 ['Caminho de uma requisição','Navegador → Render (frontend + API) → controlador HTTP → serviço de negócio → repositório → Neon. A resposta retorna pelo caminho inverso, normalmente em JSON. A interface apresenta o resultado ou uma mensagem de erro.'],
 ['Exemplo de abertura do editor','App.tsx carrega o bundle do editor em paralelo à consulta autenticada de buscarMeuPortfolio, em sessao.ts. O GET /api/v1/me/portfolio valida a sessão e busca o site da conta no backend. Só depois de receber o documento autorizado o App monta EditorDeSite. Carregar o JavaScript não concede acesso aos dados.']],arquivos:['frontend/main.tsx','frontend/compartilhado/App.tsx','backend/compartilhado/servidor.ts','backend/compartilhado/aplicacao.ts','backend/compartilhado/configuracao.ts','vite.config.ts']},
 {titulo:'02 · Autenticação, sessão e autorização',texto:'Cadastro, senha, código de acesso, recuperação e Google não são o mesmo fluxo. Todos convergem para uma identidade e uma sessão revogável. O papel administrativo não é uma propriedade que o cliente pode atribuir a si próprio.',passos:[
 ['Cadastro','TelaInicial.tsx envia os dados pelo cliente HTTP de sessao.ts. solicitarCadastro inicia a confirmação; confirmarCadastro valida o código antes de criar a conta.'],
 ['Senha e código','AutenticacaoService possui autenticar, solicitarCodigoLogin e autenticarComCodigo. criarHashSenha e conferirSenha tratam a senha com scrypt. O provedor de e-mail é uma dependência separada.'],
 ['Google','servico-google.ts concentra a integração OAuth; autenticarGoogle e vincularContaGoogle tratam a identidade no serviço, sem receber a senha do Google.'],
 ['Sessão e segurança','registrarSessaoAssinada registra a sessão associada ao JWT. Em aplicacao.ts, o verificador trusted do Fastify JWT consulta a sessão ativa no repositório e verifica identidade e papel. Os controladores protegidos chamam request.jwtVerify. A sessão pode expirar ou ser revogada mesmo com a tela aberta.'],
 ['Autenticação antes da edição','GET /api/v1/me/portfolio usa jwtVerify e PortfolioUsuarioService.buscarProprio, que consulta pelo usuário autenticado e pelo endereço do site. O editor só é montado após a leitura autorizada. O PUT repete a autenticação e a autorização antes de gravar.'],
 ['Melhoria recomendada, não implementada nesta revisão','Avaliar hooks de autenticação em rotas protegidas do Fastify para rejeitar pedidos sem sessão ainda mais cedo, mantendo propriedade e regras comerciais no serviço/repositório. Auditar todas as rotas antes de refatorar; não substituir a validação a cada operação.']],arquivos:['frontend/telas/login/TelaInicial.tsx','frontend/telas/login/sessao.ts','backend/autenticacao/controlador.ts','backend/autenticacao/servico-autenticacao.ts','backend/autenticacao/servico-google.ts','backend/autenticacao/servico-email.ts','backend/compartilhado/aplicacao.ts','backend/site-publico/controlador-usuario.ts','backend/site-publico/servico-usuario.ts','backend/compartilhado/banco/repositorio-plataforma.ts']},
 {titulo:'03 · Documento do site e modelo de dados',texto:'WebsiteDocument é a estrutura editável do site: identidade, aparência, páginas, seções e componentes. Cada componente pode conter propriedades específicas. Não se deve tratar o HTML publicado como a fonte editável.',passos:[
 ['Estrutura','AparenciaDoSite descreve propriedades globais; EstiloDoSite contém ajustes locais. PaginaDoSite agrega SecaoDoSite; ComponenteDoSite representa um elemento e seus filhos.'],
 ['Árvore','todosOsComponentes percorre os elementos recursivamente. buscarComponente encontra por ID; alterarComponenteNaArvore aplica uma alteração localizada; moverComponenteNaArvore, inserirComponenteNaArvore e removerComponenteDaArvore modificam a organização.'],
 ['Identidade independente','copiaDoComponenteComIdsNovos gera IDs para cópias, evitando reutilizar indevidamente a identidade original. Coleções e vínculos são resolvidos por módulos próprios.'],
 ['Compatibilidade','obterSite interpreta dados existentes; estiloDaSecaoComAcabamento e estruturaDoSite preservam acabamentos legados. O servidor possui contratos próprios de validação e limites de aninhamento.']],arquivos:['frontend/compartilhado/modelo-site.ts','frontend/compartilhado/opcoes-de-design.ts','frontend/compartilhado/colecoes-do-site.ts','frontend/compartilhado/componentes-vinculados.ts','backend/compartilhado/contratos.ts','backend/compartilhado/documentos/schemas.ts','backend/site-publico/servico-usuario.ts']},
 {titulo:'04 · Editor visual: conteúdo, aparência e camadas',texto:'EditorDeSite coordena o documento, página e elemento selecionados, histórico, salvamento e modos de visualização. Os painéis não são editores independentes: todos alteram o mesmo documento.',passos:[
 ['Seleção','PreviaInterativa e PainelDeCamadas identificam o elemento ou parte da composição. EditorDeSite recebe a seleção e encaminha o contexto aos painéis.'],
 ['Conteúdo','PainelDeConteudo usa o catálogo para descobrir campos editáveis. PainelDeItens apresenta os registros internos de listas, galerias e carrosséis. PainelDeRecursos trata configurações especializadas, como cardápio e movimento contínuo.'],
 ['Aparência','PainelDeAparencia controla propriedades globais ou locais. InspetorVisual reúne ajustes da seleção; AparenciaDoProduto trata produtos individuais. EmuladorDeDispositivos permite visualizar outras larguras.'],
 ['Alterações','atualizarSite mantém o histórico e sincroniza coleções/vínculos, respeitando bloqueios. Desfazer e refazer percorrem estados anteriores e futuros; o rascunho local não substitui a persistência da API.']],arquivos:['frontend/telas/editor/EditorDeSite.tsx','frontend/telas/editor/PainelDeConteudo.tsx','frontend/telas/editor/PainelDeAparencia.tsx','frontend/telas/editor/PainelDeCamadas.tsx','frontend/telas/editor/PainelDeItens.tsx','frontend/telas/editor/PainelDeRecursos.tsx','frontend/telas/editor/InspetorVisual.tsx','frontend/telas/editor/PreviaInterativa.tsx','frontend/telas/editor/catalogo-de-componentes.ts','frontend/telas/editor/rascunho-local.ts']},
 {titulo:'05 · Biblioteca, modelos e reutilização',texto:'A biblioteca cria novos elementos e seções ou reutiliza recursos próprios. Um modelo é um conjunto de dados editáveis, não uma página HTML bloqueada. A biblioteca pode usar componentes de outros projetos da mesma conta.',passos:[
 ['Catálogo','catalogo-de-componentes.ts associa tipos a rótulos e campos. BibliotecaRapida apresenta inserção e busca. BibliotecaDeVariacoes reúne modelos e estilos.'],
 ['Cópia','inventario-da-biblioteca.ts transforma os recursos de origem em receitas reutilizáveis, preservando propriedades efetivas e materializando coleções. insercao-da-biblioteca.ts gera IDs e remapeia links internos inequívocos.'],
 ['Estilo versus conteúdo','Aplicar uma aparência completa preserva o conteúdo do destino; inserir seções cria novas instâncias. Os modelos completos de portfólio, açaí e institucional são definidos em arquivos próprios.'],
 ['Importação','Os módulos de importação tratam imagens e partículas. A busca externa e a biblioteca de recursos são separadas da persistência do site.']],arquivos:['frontend/telas/editor/BibliotecaRapida.tsx','frontend/telas/editor/BibliotecaDeVariacoes.tsx','frontend/telas/editor/inventario-da-biblioteca.ts','frontend/telas/editor/insercao-da-biblioteca.ts','frontend/telas/editor/modelo-portfolio-profissional.ts','frontend/telas/editor/modelo-acai-da-thais.ts','frontend/telas/editor/modelo-g3-institucional.ts','frontend/telas/editor/importar-imagem.ts']},
 {titulo:'06 · Renderização, animação e efeitos',texto:'RenderizadorDeSite recebe o documento e decide como cada tipo aparece. O modo de edição adiciona seleção e edição contextual. O modo público usa o conteúdo publicado sem os controles de edição.',passos:[
 ['Estilos','O renderizador aplica aparência global, estilos locais, estrutura e acabamento de seções. renderizador-de-site.css define layout responsivo e variantes.'],
 ['Movimento','FluxoContinuo implementa mídia contínua e cascata em canvas 2D, com origem, textura e sobreposição. fluxo.ts contém a configuração e normalização.'],
 ['Partículas e marca','fragmentos-metalicos.ts e marca-fragmentavel.ts concentram as regras dos efeitos. A marca pode usar uma malha automática ou personalizada. O efeito do cursor é renderizado separadamente.'],
 ['3D','cena-3d.ts normaliza a configuração e resolve propriedades de objetos; Cena3D.tsx cria geometria, material, luz e interação. Existe fallback quando WebGL não está disponível. Não é um modelador livre de malhas 3D.']],arquivos:['frontend/telas/site-publico/RenderizadorDeSite.tsx','frontend/telas/site-publico/renderizador-de-site.css','frontend/telas/site-publico/FluxoContinuo.tsx','frontend/compartilhado/fluxo.ts','frontend/compartilhado/fragmentos-metalicos.ts','frontend/compartilhado/marca-fragmentavel.ts','frontend/compartilhado/cena-3d.ts','frontend/telas/site-publico/Cena3D.tsx','frontend/telas/site-publico/EfeitoDoCursor.tsx']},
 {titulo:'07 · Rascunho, publicação e site público',texto:'Salvar e publicar são operações distintas. Uma edição do proprietário não deve aparecer para visitantes até a publicação. A autorização comercial deve ser verificada no backend, não apenas na interface.',passos:[
 ['Antes de editar','App.tsx chama buscarMeuPortfolio em sessao.ts. O controlador GET /api/v1/me/portfolio verifica a sessão, e buscarProprio restringe a consulta ao proprietário. Só o rascunho autorizado retorna ao editor.'],
 ['Salvar ou publicar','EditorDeSite.gravar chama salvarMeuPortfolio em sessao.ts. O PUT /api/v1/me/portfolio recebe conteúdo, revisão esperada e intenção de publicar. O contrato valida a estrutura; jwtVerify revalida a sessão; a identidade vem da sessão, não do corpo. O repositório restringe a gravação à conta e à revisão.'],
 ['Decisão','PortfolioUsuarioService.salvar encaminha rascunhos a gravar. Ao publicar, verifica suspensão, autorização, limites de sites e recursos do plano, percorrendo inclusive os componentes filhos.'],
 ['Persistência','O repositório grava versões e controla conflitos de revisão. Um rascunho não altera a versão pública. Publicar atualiza a versão pública de forma atômica. despublicar retira a versão pública sem perder o rascunho. sanitizar-estado-visual.ts participa do tratamento dos dados editáveis.'],
 ['Respostas que o QA deve validar','401: sessão inválida; 404: site não encontrado na conta; 400: dados inválidos; 409: revisão em conflito ou limite de publicação; 402: assinatura necessária; 403: operação comercial não autorizada. Um erro não deve substituir a última versão pública válida.'],
 ['Visitante','controlador-publico.ts e buscarPublicado resolvem o documento público pelo endereço. metadados-da-pagina.ts trata a representação de compartilhamento. O visitante não deve receber o rascunho ou credenciais.']],arquivos:['frontend/compartilhado/App.tsx','frontend/telas/login/sessao.ts','frontend/telas/editor/EditorDeSite.tsx','backend/compartilhado/aplicacao.ts','backend/site-publico/controlador-usuario.ts','backend/site-publico/servico-usuario.ts','backend/assinaturas/servico-assinaturas.ts','backend/site-publico/controlador-publico.ts','backend/site-publico/banco/repositorio-portfolio.ts','backend/compartilhado/banco/repositorio-plataforma.ts','backend/site-publico/sanitizar-estado-visual.ts','backend/site-publico/metadados-da-pagina.ts','tests/e2e/rascunho-e-publicacao.spec.ts','tests/unitario/publicacao-atomica.test.mjs']},
 {titulo:'08 · Comercial, planos, pagamentos e permissões',texto:'Comercial administra usuários, sites, planos, pagamentos, serviços e histórico. O estado comercial influencia a publicação; o rascunho permanece editável segundo as regras aplicáveis. A confirmação de um pagamento não deve ser confundida com o simples envio de comprovante.',passos:[
 ['Acesso','ServicoAssinaturas.autorizacaoDePublicacao calcula o acesso por papel, assinatura, cortesia e período gratuito. autorizacaoParaPublicar também inicializa o período gratuito elegível. recursosParaPublicar determina recursos permitidos.'],
 ['Pix','solicitarPagamento cria a solicitação; informarPagamento registra a informação enviada pela pessoa; confirmarPagamento ou recusarPagamento são decisões administrativas. br-code.ts trata a representação Pix.'],
 ['Administração','ServicoAdministracao e os controladores administrativos tratam contas e sites. A suspensão, reativação e alteração de plano têm regras próprias e registros de auditoria.'],
 ['Serviços','ServicoServicos e ServicoAutorizacao tratam solicitações de serviços e permissões de edição; a autorização concedida deve ser verificada pelo servidor.']],arquivos:['frontend/telas/comercial/Comercial.tsx','frontend/telas/comercial/AbaUsuarios.tsx','frontend/telas/comercial/AbaPagamentos.tsx','frontend/telas/assinatura/MinhaAssinatura.tsx','backend/assinaturas/servico-assinaturas.ts','backend/assinaturas/controlador-assinaturas.ts','backend/assinaturas/br-code.ts','backend/administracao/servico-administracao.ts','backend/servicos/servico-servicos.ts','backend/servicos/servico-autorizacao.ts']},
 {titulo:'09 · Cardápio, pedido, assistente e IA',texto:'O cardápio e o assistente são funcionalidades diferentes. O pedido é montado a partir do catálogo e das escolhas do visitante. A IA de geração produz um documento limitado e validado; não executa código arbitrário recebido do provedor.',passos:[
 ['Pedido','pedido.ts contém a lógica compartilhada do pedido; PedidoNoSite.tsx apresenta a interação ao visitante. PainelDeRecursos permite alterar categorias, produtos e complementos, e o componente WhatsApp configura o encaminhamento.'],
 ['Assistente','backend/assistente concentra contratos, fluxos, motor-de-respostas e serviço. AssistenteDoSite apresenta a experiência pública. Rascunho e versão publicada possuem tratamento próprio.'],
 ['Geração','PainelDeGeracaoIA solicita a geração e geracao-de-layout.ts transforma o plano em elementos editáveis. O contrato delimita tipos e quantidades.'],
 ['Provedor','servico-geracao-ia.ts verifica habilitação e configuração, chama o provedor com resposta estruturada e timeout, rejeita resposta incompleta ou fora do contrato. A geração depende de configuração e cotas; não significa disponibilidade garantida.']],arquivos:['frontend/compartilhado/pedido.ts','frontend/telas/site-publico/PedidoNoSite.tsx','frontend/telas/editor/PainelDeRecursos.tsx','backend/assistente/motor-de-respostas.ts','backend/assistente/servico-assistente.ts','frontend/telas/site-publico/AssistenteDoSite.tsx','frontend/telas/editor/PainelDeGeracaoIA.tsx','frontend/telas/editor/geracao-de-layout.ts','backend/editor/contrato-geracao-ia.ts','backend/editor/servico-geracao-ia.ts']},
 {titulo:'10 · Banco, API e infraestrutura',texto:'Infraestrutura é o conjunto de recursos que permite executar, publicar e monitorar o Prumo G3. GitHub guarda o código, GitHub Actions executa o CI, Render executa a aplicação e Neon mantém os dados PostgreSQL. Brevo envia e-mails transacionais e Google OAuth permite autenticação externa. Cada serviço tem uma responsabilidade distinta. Esta é a arquitetura documentada; consulte Estado atual para medições do processo em execução.',passos:[
 ['Banco','repositorio-plataforma.ts implementa a persistência da plataforma, incluindo alternativas para teste. repositorio-portfolio.ts trata operações relacionadas ao documento. As migrations SQL são numeradas e executar.ts coordena sua execução.'],
 ['Contrato','schemas.ts declara estruturas e documentos-openapi.ts auxilia os contratos das rotas. O exportador gera docs/openapi.yaml; Swagger exibe endpoints, parâmetros, respostas e segurança.'],
 ['Saúde','controlador-saude.ts separa liveness, readiness, diagnóstico administrativo e inventário técnico. monitoramento.ts acumula métricas e incidentes em memória.'],
 ['Hospedagem e ambientes','Homologação: https://g3-api-hml.onrender.com, branch dev. Produção: https://prumog3.onrender.com, branch main. Ambos são serviços web Render configurados para deploy automático após os checks de CI, conforme verificação de 07/12/2026. Vercel não integra o fluxo oficial. render.yaml descreve a homologação; o dashboard é a configuração operacional efetiva.'],
 ['Banco e segredos','Neon hospeda PostgreSQL. DATABASE_URL é a conexão da aplicação; DATABASE_URL_UNPOOLED é a conexão direta usada pelas migrations. O repositório consulta e grava dados por conta. Segredos ficam no ambiente do servidor; não entram no bundle. A separação real das conexões de homologação e produção precisa ser confirmada no painel antes de testes com gravação.'],
 ['CI: integração contínua','Ao enviar código a dev ou main, ou atualizar um Pull Request, o workflow API Validation instala dependências, compila, verifica segurança, smoke, OpenAPI, testes unitários, E2E, comercial, HttpOnly, MFA e um job PostgreSQL. Falha impede a aprovação; não apague a evidência para obter verde.'],
 ['CD: entrega e publicação','Após os checks aprovados, Render pode publicar dev na homologação. O QA valida a versão e o ambiente antes de integrar dev em main. O CI de main antecede a publicação em produção. Build instala dependências e compila front/API; inicialização aplica migrations e inicia o servidor. CI verde não comprova deploy concluído.'],
 ['Diagnóstico de falhas','Página lenta: verifique rede, partida a frio do Render e latência da API. Health 200 só indica processo vivo. Readiness 503 indica problema de prontidão, inclusive banco. HTTP 401 exige verificar sessão; 403 exige conferir autorização; 5xx exige consultar logs e dependências. Acompanhe p95, erros, commit e ambiente em Estado atual.'],
 ['Recuperação e limites','Rollback no Render restaura código, não dados do Neon. Confirme compatibilidade de migrations antes de reverter. Backups, entrega real de e-mails e data do deploy dependem de evidência externa; não confunda Não verificado com Funcionando. O monitoramento em memória reinicia junto com o processo. Monitor externo e teste de restauração são melhorias a validar.']],arquivos:['backend/compartilhado/banco/repositorio-plataforma.ts','backend/compartilhado/banco/migracoes/executar.ts','backend/compartilhado/documentos/schemas.ts','backend/compartilhado/documentos/documentos-openapi.ts','backend/compartilhado/controlador-saude.ts','backend/compartilhado/monitoramento.ts','backend/compartilhado/servico-infraestrutura.ts','backend/compartilhado/validacao/exportar-openapi.ts','backend/compartilhado/servidor.ts','backend/compartilhado/aplicacao.ts','backend/compartilhado/configuracao.ts','frontend/telas/comercial/AbaInfraestrutura.tsx','package.json','render.yaml','.github/workflows/api-validation.yml']},
 {titulo:'11 · Testes, build e manutenção',texto:'Não confunda um cenário existente no código com um teste executado e aprovado. O índice mostra a existência dos arquivos e declarações, não seus resultados atuais.',passos:[
 ['Unitários','tests/unitario contém cenários de regras, contratos, autenticação, edição e comércio. npm run test:unit executa os testes Node com TSX.'],
 ['E2E','tests/e2e exercita fluxos via Playwright; servidor-teste.ts prepara o ambiente descartável. O uso de BASE_URL exige cuidados para evitar mutação de ambientes reais.'],
 ['Validação','npm run validate:api verifica a fumaça da API; npm run docs:openapi:check verifica o contrato. npm run build compila frontend e backend. O workflow integra essas etapas.'],
 ['Documentação viva','npm run docs:codigo lê os arquivos do projeto e gera metadados do código. O endpoint administrativo entrega o índice desta compilação. A leitura do código e a revisão funcional continuam necessárias.']],arquivos:['package.json','playwright.config.ts','tests/e2e/servidor-teste.ts','tests/e2e/auditoria-componentes.spec.ts','tests/e2e/fidelidade-previa-publicacao.spec.ts','tests/e2e/biblioteca-entre-projetos.spec.ts','backend/compartilhado/validacao/fumaca-api.ts','.github/workflows/api-validation.yml','gerar-documentacao-tecnica.mjs']}
]
const descricoes:Record<string,string>={
 'EditorDeSite.tsx':'Controlador React do editor: documento atual, seleção, histórico, modos, painéis e operações de persistência. É o ponto de partida para investigar ações da interface.',
 'PainelDeConteudo.tsx':'Exibe os controles de conteúdo de acordo com o contexto selecionado. Transforma entradas em alterações do documento. Inclui identificação global, páginas, seções e campos do catálogo.',
 'PainelDeAparencia.tsx':'Edita o estilo global, de seção ou de componente e ajustes especializados. Usa a seleção do editor para saber qual objeto alterar.',
 'PainelDeCamadas.tsx':'Apresenta a árvore de elementos e partes das composições, mantendo seleção, visibilidade e bloqueios.',
 'PainelDeItens.tsx':'Gerencia itens de listas, galerias e carrosséis, edição de imagem, ordem e seleção individual.',
 'PainelDeRecursos.tsx':'Implementa formulários especializados de movimento, cardápio, WhatsApp e missões; envia mudanças ao documento editável.',
 'RenderizadorDeSite.tsx':'Converte o documento do site em elementos React, estilos e interações. É compartilhado entre a prévia e a página pública.',
 'modelo-site.ts':'Contrato de domínio do frontend, catálogo inicial, operações sobre árvore de elementos, normalização e compatibilidade de documentos.',
 'servico-usuario.ts':'Regra de negócio de sites por conta: criação, leitura própria e pública, revisão, salvamento, publicação, despublicação, endereço e limites.',
 'repositorio-plataforma.ts':'Implementações de persistência da plataforma. Agrupa operações de contas, sessões, sites, assinaturas, pagamentos, serviços e auditoria.',
 'servico-autenticacao.ts':'Valida autenticação, confirmação, recuperação, senha e vinculação de identidade. Recebe dependências de persistência e envio de e-mail.',
 'servico-assinaturas.ts':'Implementa regras de acesso comercial, período gratuito, cotas, pagamentos, suspensão, cortesia e auditoria.',
 'aplicacao.ts':'Monta o servidor Fastify e registra contratos, autenticação, serviços, rotas e tratamento de erros.',
 'configuracao.ts':'Centraliza a configuração do servidor e decisões de ambiente. Os valores privados não fazem parte da documentação.',
 'schemas.ts':'Declara contratos estruturais de documentos e requisições para validação e documentação OpenAPI.',
 'controlador-saude.ts':'Registra endpoints de liveness, readiness, diagnóstico, inventário e documentação administrativa.',
 'gerar-documentacao-tecnica.mjs':'Analisa declarações, dependências e referências HTTP com o compilador TypeScript; gera metadados estáticos sem copiar código ou valores privados.',
 'package.json':'Define dependências, versão e scripts de desenvolvimento, compilação, documentação e testes.',
 'package-lock.json':'Registra a resolução exata das dependências para instalação reproduzível.',
 'render.yaml':'Configuração versionada de implantação do serviço.',
 'api-validation.yml':'Workflow que instala dependências e Chromium, compila, valida API/OpenAPI e executa testes unitários e E2E.',
 'documentos-openapi.ts':'Auxilia a declaração de contratos HTTP, segurança e descrições para o Swagger.',
 'servico-geracao-ia.ts':'Configura o provedor de geração e valida sua resposta estruturada antes de retornar um plano.',
 'servico-email.ts':'Abstrai o envio de mensagens e a integração de e-mail; configuração não prova entrega real.',
 'servico-google.ts':'Trata a integração de identidade OAuth com Google.',
 'FluxoContinuo.tsx':'Renderiza mídia contínua e cascata 2D, com transformações e seleção das camadas no editor.',
 'Cena3D.tsx':'Renderiza os objetos 3D e trata interação, seleção, luz, materiais e fallback.',
 'BibliotecaDeVariacoes.tsx':'Interface para receitas de seções, componentes, estilos e reutilização de projetos próprios.',
 'inventario-da-biblioteca.ts':'Converte os documentos de origem em receitas disponíveis no catálogo, preservando configurações efetivas.',
 'insercao-da-biblioteca.ts':'Insere receitas na árvore de destino, gera identificadores novos e resolve links entre seções copiadas.',
 'sessao.ts':'Cliente HTTP de autenticação e operações privadas/públicas de sites; manipula os dados de sessão utilizados pelo frontend.',
 'Comercial.tsx':'Organiza a central administrativa em abas de gestão, operação e histórico.',
 'AbaInfraestrutura.tsx':'Consulta saúde e inventário da infraestrutura e oferece acesso à documentação e Swagger.',
 'DocumentacaoTecnica.tsx':'Exibe o manual de arquitetura e o índice de arquivos/declarações retornado pelo endpoint administrativo.',
 'executar.ts':'Executor das migrations SQL no diretório de banco; acompanha a evolução do esquema.'
}
const explicacoes:Record<string,string>={
 'AutenticacaoService.solicitarCadastro':'Inicia o cadastro com confirmação por código; a conta não fica autenticada apenas por solicitar o envio.',
 'AutenticacaoService.confirmarCadastro':'Confirma o código e conclui a criação da conta. A persistência e a sessão são tratadas no fluxo do servidor.',
 'AutenticacaoService.autenticar':'Valida as credenciais e as regras de acesso para autenticação por senha.',
 'AutenticacaoService.autenticarComCodigo':'Valida o código de login, distinto do código usado no cadastro ou na redefinição.',
 'AutenticacaoService.registrarSessaoAssinada':'Registra a sessão associada ao token assinado, permitindo conferência e revogação no servidor.',
 'ServicoAssinaturas.autorizacaoDePublicacao':'Busca a conta, assinatura, cortesia e período gratuito e retorna a origem do acesso e seu limite.',
 'ServicoAssinaturas.autorizacaoParaPublicar':'Reutiliza o acesso existente ou inicia o período gratuito para conta elegível. Não reinicia um período vencido nem concede novo período a contas com acesso anterior.',
 'ServicoAssinaturas.confirmarPagamento':'Valida o identificador e a referência bancária, busca pagamento e assinatura, calcula dias de acesso e solicita confirmação manual ao repositório. Rejeita duplicidade, pagamento não informado e referência em uso; registra auditoria e solicita aviso à conta.',
 'PortfolioUsuarioService.salvar':'Rascunho segue diretamente para gravar. Publicação verifica suspensão, limite e recursos comerciais, inclusive nos filhos dos elementos, antes de gravar a versão pública.',
 'PortfolioUsuarioService.buscarPublicado':'Busca a versão publicada por endereço, rejeita site inexistente ou suspenso e devolve o estado visual tratado.',
 'PortfolioUsuarioService.buscarProprio':'Busca o documento da conta autenticada e inclui os endereços anteriores associados. Não usa a consulta pública para retornar o rascunho.',
 'PortfolioUsuarioService.despublicar':'Busca o documento próprio e grava a operação de despublicação com a revisão esperada, preservando o rascunho.',
 'atualizarSite':'Aplica a alteração ao estado atual, sincroniza coleções e vínculos, respeita bloqueios, guarda o estado anterior e limpa o histórico de refazer.',
 'alterarComponenteNaArvore':'Localiza a instância pelo ID na árvore e aplica a função de alteração; as demais instâncias permanecem na estrutura.',
 'todosOsComponentes':'Percorre os componentes e seus filhos, produzindo uma lista plana que permite contagem, validação e busca.',
 'buscarComponente':'Procura o elemento por identificador inclusive nos níveis internos da árvore.',
 'copiaDoComponenteComIdsNovos':'Duplica a estrutura e atribui novos identificadores também aos filhos, preservando os dados da composição.',
 'criarComponente':'Produz o documento inicial de um tipo do catálogo, incluindo campos necessários e valores padrão do tipo.',
 'criarSite':'Monta o documento inicial a partir do tipo, segmento, nome e estilo inicial selecionados.',
 'estiloDaSecaoComAcabamento':'Resolve o acabamento de uma seção, preservando a compatibilidade com modelos antigos e suas configurações explícitas.',
 'estruturaDoSite':'Resolve a estrutura visual efetiva, incluindo a compatibilidade com modelos legados.',
 'gerarPlanoIA':'Envia a solicitação ao provedor com esquema JSON, timeout e limites de resposta; rejeita respostas incompletas ou inválidas e retorna o plano validado.',
 'inventariarFontes':'Percorre páginas, seções e componentes de projetos de origem, materializa dados efetivos e constrói itens da biblioteca.',
 'inserirReceitasEmLote':'Insere cópias das receitas no destino, com novos identificadores e remapeamento de links internos quando o destino é inequívoco.'
}
const explicarSimbolo=(s:Simbolo)=>{
 const n=s.nome
 const especifica=explicacoes[s.pai?s.pai+'.'+n:n]
 if(especifica)return especifica
 if(s.classe==='interface')return 'Contrato de dados TypeScript'+(s.membros.length?' com campos declarados abaixo.':' utilizado durante a verificação estática.')
 if(s.classe==='tipo')return 'Tipo TypeScript que delimita os valores ou estruturas aceitos pelo código.'
 if(s.classe==='classe')return 'Classe que agrupa estado e operações. Consulte os métodos identificados pelo nome da classe.'
 if(s.classe==='constante')return 'Declaração exportada; o valor não é reproduzido nesta documentação.'
 const verbos:Array<[RegExp,string]>=[
 [/^(register|registrar).*(Routes|Rotas)$/i,'Registra as rotas HTTP deste domínio no servidor.'],
 [/^(buscar|obter|listar|consultar|carregar|get|find|read)/i,'Operação de consulta ou recuperação; confira as chamadas e parâmetros para identificar a origem dos dados.'],
 [/^(criar|gerar|iniciar|build|create)/i,'Cria ou inicializa uma estrutura/serviço, conforme os parâmetros declarados.'],
 [/^(atualizar|alterar|editar|mudar|definir|set)/i,'Aplica uma alteração na estrutura ou estado identificado pelo nome.'],
 [/^(excluir|remover|apagar|delete|cancelar|revogar)/i,'Executa uma remoção ou revogação; confira a validação e o escopo no código.'],
 [/^(validar|conferir|verificar|pode|normalizar|sanitizar)/i,'Verifica, normaliza ou restringe valores antes de seu uso.'],
 [/^(salvar|gravar|publicar|despublicar|persistir)/i,'Executa uma operação de persistência ou mudança do estado de publicação.'],
 [/^(confirmar|autenticar|autorizar|solicitar)/i,'Coordena uma operação de autenticação, autorização ou solicitação.'],
 [/^(render|desenhar|estilo|calcular|medir)/i,'Calcula ou produz a representação derivada da entrada.']
 ]
 if(/^[A-Z]/.test(n)&&s.classe==='função')return 'Função nomeada em PascalCase; em arquivos TSX geralmente representa um componente da interface.'
 return verbos.find(([r])=>r.test(n))?.[1]??'Rotina identificada no código. Os parâmetros, chamadas diretas e intervalo de linhas auxiliam sua leitura.'
}
function explicarArquivo(a:ArquivoDocumentado){
 const nome=a.caminho.split('/').pop()!
 if(descricoes[nome])return descricoes[nome]
 if(a.tipo==='sql')return 'Migration versionada: '+nome.replace(/^\d+-/,'').replace(/\.sql$/,'').replace(/-/g,' ')+'. Abaixo estão as tabelas e operações SQL identificadas no arquivo.'
 if(a.tipo==='biblioteca')return 'Dependência externa distribuída no projeto. O índice não analisa o código minificado do fornecedor.'
 if(a.tipo==='css')return 'Folha de estilos de '+nome.replace(/\.css$/,'').replace(/-/g,' ')+'. As regras tratam a apresentação e o layout dos elementos que usam esses seletores.'
 if(a.caminho.startsWith('tests/'))return 'Código de teste/reprodução de '+nome.replace(/\.(spec|test)\.(ts|mjs)$/,'').replace(/-/g,' ')+'. Consulte as declarações e as linhas dos cenários. Não representa uma execução aprovada.'
 if(a.tipo==='json'||a.tipo==='yml'||a.tipo==='yaml'||a.tipo==='html')return 'Arquivo de configuração, dados ou estrutura de '+nome.replace(/\.[^.]+$/,'').replace(/-/g,' ')+'. O conteúdo literal não é publicado neste índice.'
 if(nome.startsWith('controlador'))return 'Camada HTTP do domínio '+a.grupo.split(' / ').pop()+'. Registra operações, contratos e encaminha a execução aos serviços.'
 if(nome.startsWith('servico'))return 'Camada de regras de negócio de '+nome.replace(/^servico-/,'').replace(/\.ts$/,'').replace(/-/g,' ')+'. Consulte as classes e funções declaradas.'
 if(nome.startsWith('modelo-'))return 'Dados e rotinas de composição do modelo '+nome.replace(/^modelo-/,'').replace(/\.ts$/,'').replace(/-/g,' ')+'.'
 return 'Módulo de '+a.grupo.toLowerCase()+' relacionado a '+nome.replace(/\.[^.]+$/,'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/-/g,' ')+'. A estrutura abaixo é extraída do arquivo real.'
}
const normalizar=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export default function DocumentacaoTecnica({commit}:{commit?:string|null}){
 const leitura=useRef<HTMLElement>(null)
 const revisao=commit&&/^[a-f0-9]{7,40}$/i.test(commit)?commit:'dev'
 const linkFonte=(p:string)=>'https://github.com/AnaPLysyk/Prumo-G3/blob/'+revisao+'/'+p.split('/').map(encodeURIComponent).join('/')
 const [dados,setDados]=useState<ArquivoDocumentado[]>([])
 const [erro,setErro]=useState('')
 const [carregando,setCarregando]=useState(true)
 const [capitulo,setCapitulo]=useState(0)
 const [arquivo,setArquivo]=useState('')
 const [grupo,setGrupo]=useState('')
 const [busca,setBusca]=useState('')
 const [limite,setLimite]=useState(50)
 const [buscaSimbolo,setBuscaSimbolo]=useState('')
 const [tentativa,setTentativa]=useState(0)
 useEffect(()=>{let ativo=true;setCarregando(true);setErro('');buscarDocumentacaoCodigo().then(d=>{if(ativo)setDados(d)}).catch(()=>{if(ativo)setErro('Não foi possível carregar o índice desta compilação.')}).finally(()=>{if(ativo)setCarregando(false)});return()=>{ativo=false}},[tentativa])
 const grupos=useMemo(()=>Array.from(new Set(dados.map(a=>a.grupo))).sort(),[dados])
 const filtrados=useMemo(()=>{const q=normalizar(busca.trim());return dados.filter(a=>(!grupo||a.grupo===grupo)&&(!q||normalizar(a.caminho+' '+a.simbolos.map(s=>s.nome+' '+s.pai).join(' ')+' '+a.rotas.join(' ')).includes(q)))},[dados,grupo,busca])
 const atual=dados.find(a=>a.caminho===arquivo)
 const [navegacao,setNavegacao]=useState(0)
 useLayoutEffect(()=>{
  const painel=leitura.current
  if(!painel)return
  painel.scrollTop=0
  if(navegacao===0){const corpo=painel.closest('.comercial__corpo');if(corpo)corpo.scrollTop=0}
  if(navegacao>0&&(window.innerWidth<=720||window.innerHeight<=420))painel.scrollIntoView({block:'start',behavior:'instant'})
 },[navegacao,arquivo,capitulo])
 const mostrarLeitura=()=>setNavegacao(n=>n+1)
 const abrir=(p:string)=>{setArquivo(p);setBuscaSimbolo('');mostrarLeitura()}
 const c=capitulos[capitulo]
 return <section className="codigo-doc" aria-label="Documentação do código Prumo G3">
  <div className="codigo-doc__layout">
   <aside className="codigo-doc__indice" aria-label="Índice da documentação">
    <h4>Guia de leitura</h4><nav aria-label="Capítulos do código">{capitulos.map((m,i)=><button type="button" key={m.titulo} aria-current={!arquivo&&i===capitulo?'page':undefined} onClick={()=>{setCapitulo(i);setArquivo('');mostrarLeitura()}}>{m.titulo}</button>)}</nav>
    <h4>Explorar os arquivos</h4>
    {dados.length>0&&<small className="codigo-doc__inventario-total">{dados.length} arquivos · {dados.reduce((n,a)=>n+a.simbolos.length,0).toLocaleString('pt-BR')} declarações</small>}
    <label>Buscar arquivo, função ou rota<input type="search" aria-label="Buscar no código" value={busca} onChange={e=>{setBusca(e.target.value);setLimite(50)}} placeholder="Ex.: salvar, JWT, cardápio"/></label>
    <label>Módulo<select aria-label="Módulo do código" value={grupo} onChange={e=>{setGrupo(e.target.value);setLimite(50)}}><option value="">Todos os módulos</option>{grupos.map(g=><option key={g}>{g}</option>)}</select></label>
    {carregando?<p role="status">Carregando índice do código…</p>:erro?<div role="alert">{erro} <button type="button" onClick={()=>setTentativa(t=>t+1)}>Tentar novamente</button></div>:<><small>{filtrados.length} arquivos encontrados</small><div className="codigo-doc__arquivos" role="list" aria-label="Arquivos do código">{filtrados.slice(0,limite).map(a=><div role="listitem" key={a.caminho}><button type="button" aria-current={arquivo===a.caminho?'page':undefined} onClick={()=>abrir(a.caminho)}><strong>{a.caminho.split('/').pop()}</strong><small>{a.caminho.substring(0,a.caminho.lastIndexOf('/'))||'Raiz'}</small></button></div>)}</div>{limite<filtrados.length&&<button type="button" onClick={()=>setLimite(n=>n+50)}>Mostrar mais arquivos</button>}</>}
   </aside>
   <article ref={leitura} className="codigo-doc__leitura" aria-label="Explicação do código">
    {!arquivo?<><p className="codigo-doc__legenda">GUIA DE DESENVOLVIMENTO</p><h4>{c.titulo}</h4><p>{c.texto}</p>{c.passos.map(([titulo,explicacao],i)=><section key={titulo}><h5>{i+1}. {titulo}</h5><p>{explicacao}</p></section>)}<h5>Leia os arquivos nesta ordem</h5><ol className="codigo-doc__referencias">{c.arquivos.map(p=><li key={p}><button type="button" disabled={!dados.some(a=>a.caminho===p)} onClick={()=>abrir(p)}>{p}</button></li>)}</ol></>:atual?<><button className="codigo-doc__voltar" type="button" onClick={()=>{setArquivo('');mostrarLeitura()}}>‹ Voltar ao guia</button><p className="codigo-doc__legenda">{atual.grupo}</p><h4>{atual.caminho.split('/').pop()}</h4><code className="codigo-doc__caminho">{atual.caminho}</code><p>{explicarArquivo(atual)}</p><p className="codigo-doc__meta">{atual.linhas} linhas · {atual.simbolos.length} declarações identificadas · {atual.tipo}</p>
    {atual.dependencias.length>0&&<section><h5>Dependências importadas</h5><p>Referências de importação encontradas neste arquivo.</p><ul className="codigo-doc__tags">{atual.dependencias.map(d=><li key={d}><code>{d}</code></li>)}</ul></section>}
    {atual.rotas.length>0&&<section><h5>Referências HTTP</h5><p>Chamadas com método e caminho literais identificadas; o contrato completo está no Swagger.</p><ul className="codigo-doc__tags">{atual.rotas.map(d=><li key={d}><code>{d}</code></li>)}</ul></section>}
    {atual.tabelas.length>0&&<section><h5>Tabelas referenciadas</h5><ul className="codigo-doc__tags">{atual.tabelas.map(d=><li key={d}><code>{d}</code></li>)}</ul><p>Operações identificadas: {atual.operacoes.join(', ')||'—'}</p></section>}
    {atual.regras>0&&<p>{atual.regras} blocos de regras CSS estimados pela contagem de chaves.</p>}
    {atual.casos.length>0&&<p>Declarações de cenários identificadas nas linhas: {atual.casos.join(', ')}.</p>}
    {atual.simbolos.length>0&&<section><h5>Declarações e funções</h5><p>Localização extraída do código. As descrições por nome são auxiliares de leitura, não uma análise semântica completa.</p><input type="search" aria-label="Filtrar declarações" value={buscaSimbolo} onChange={e=>setBuscaSimbolo(e.target.value)} placeholder="Filtrar nesta unidade"/><div className="codigo-doc__simbolos">{atual.simbolos.filter(s=>normalizar(s.pai+' '+s.nome).includes(normalizar(buscaSimbolo))).map((s,i)=><details key={s.linha+'-'+s.nome+'-'+i}><summary><span><code>{s.pai?s.pai+'.':''}{s.nome}{s.classe==='função'||s.classe==='método'?'('+s.parametros.join(', ')+')':''}</code><small>{s.classe}{s.exportado?' · exportado':''} · linhas {s.linha}–{s.fim}</small></span></summary><p>{explicarSimbolo(s)}</p>{s.membros.length>0&&<><b>Campos declarados</b><p>{s.membros.join(', ')}</p></>}{s.chamadas.length>0&&<><b>Chamadas identificadas neste bloco</b><p>{s.chamadas.join(', ')}</p></>}<a href={linkFonte(atual.caminho)+'#L'+s.linha+'-L'+s.fim} target="_blank" rel="noreferrer">Ler esta declaração no GitHub</a></details>)}</div></section>}
    <a href={linkFonte(atual.caminho)} target="_blank" rel="noreferrer">Consultar arquivo no GitHub ({revisao==='dev'?'branch dev':revisao.slice(0,7)})</a></>:<p>Arquivo não encontrado no índice desta compilação.</p>}
    <p className="codigo-doc__nota">Índice gerado no build a partir dos arquivos do projeto, sem dados de contas, valores de configuração ou código-fonte integral. Referências automáticas complementam o manual; não comprovam que todas as rotinas foram executadas ou revisadas.</p>
   </article>
  </div>
 </section>
}
