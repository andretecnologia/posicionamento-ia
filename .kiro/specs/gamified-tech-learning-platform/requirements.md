# Requirements Document

## Introduction

Esta especificação descreve uma plataforma web gamificada para preparação de entrevistas técnicas de engenharia de software. A plataforma é uma aplicação responsiva de arquivo único (HTML5 + CSS3 + JavaScript Vanilla ES6+) que guia a pessoa usuária por conteúdos de fundamentos de engenharia, SRE, Cloud/DevOps, sistemas distribuídos, DDD, testes, IA aplicada e comportamental/liderança.

A experiência combina quatro modos de estudo (Jornada, Entrevista, Livre e Revisão) com um sistema de gamificação (XP, níveis, conquistas e ofensiva diária). O conteúdo é enriquecido em tempo real por chamadas à API da Anthropic com a ferramenta de busca na web (`web_search`). O estado da sessão é persistido em `sessionStorage`, com importação e exportação via JSON.

A estética é "RPG tech gamificado" em modo escuro por padrão, com microinterações (números de XP flutuantes, confetes em conquistas, barras de progresso animadas) e layout mobile-first.

Este documento define os requisitos funcionais e não funcionais usando padrões EARS e regras de qualidade INCOSE.

## Glossary

- **Plataforma**: A aplicação web de arquivo único como um todo, responsável por orquestrar telas, modos e estado.
- **Onboarding**: O subsistema de boas-vindas exibido na primeira abertura, responsável por coletar nome, cargo e nível de conhecimento.
- **Painel**: A tela principal (dashboard) que apresenta cabeçalho, navegação e acesso aos modos.
- **Navegacao**: O componente de navegação que aparece como barra lateral em telas largas e como barra inferior em telas estreitas.
- **Modo_Jornada**: O subsistema de estudo guiado e progressivo com mapa de nós conectados.
- **Modo_Entrevista**: O subsistema que simula uma entrevista técnica real com geração de perguntas e relatório final.
- **Modo_Livre**: O subsistema de exploração livre por busca de conceitos técnicos.
- **Modo_Revisao**: O subsistema que gera planos de revisão personalizados com base no desempenho.
- **Sistema_Gamificacao**: O subsistema responsável por XP, níveis, conquistas, ofensiva diária e multiplicadores.
- **Tela_Progresso**: A tela que apresenta gráficos e estatísticas de proficiência e atividade.
- **Gerenciador_Estado**: O subsistema responsável por ler, atualizar e persistir o estado em `sessionStorage`.
- **Importador_Exportador**: O subsistema responsável por exportar, importar e resetar o estado da sessão.
- **Cliente_API**: O subsistema responsável por realizar chamadas à API da Anthropic e processar a resposta.
- **Gerenciador_Chave**: O subsistema responsável por coletar, armazenar e usar a chave de API da Anthropic.
- **XP**: Pontos de experiência atribuídos por ações do usuário (acertos, conclusões, entrevistas).
- **Nivel**: Faixa de progressão com título temático calculada a partir do XP acumulado.
- **Ofensiva**: Contador de dias consecutivos de estudo (streak).
- **Conquista**: Distintivo visual (badge) concedido ao cumprir uma condição específica.
- **Modulo**: Uma área de conteúdo (ex.: Fundamentos de Engenharia) composta por subtópicos.
- **Licao**: Unidade de aprendizagem dentro de um Modulo, composta por explicação, perguntas e feedback.
- **Lista_Revisao**: Coleção de conceitos marcados pelo usuário ou pelo sistema como "preciso revisar".
- **Estado_Sessao**: O objeto JSON persistido em `sessionStorage` com a estrutura definida no Requisito de persistência.
- **web_search**: A ferramenta de busca na web disponibilizada à API da Anthropic via parâmetro `tools`.
- **Bloco_Conteudo**: Cada elemento do array `content` retornado pela API (do tipo `text` ou `tool_use`).
- **Alvo_Toque**: Área interativa tocável na interface, medida em pixels CSS.

## Requirements

### Requisito 1: Onboarding na Primeira Abertura

**User Story:** Como nova pessoa usuária, quero um fluxo de boas-vindas que colete meu nome, cargo e nível, para que a plataforma personalize minha experiência desde o início.

#### Critérios de Aceitação

1. WHEN a Plataforma é aberta e o Gerenciador_Estado não encontra dados no `sessionStorage`, THE Onboarding SHALL exibir a tela de boas-vindas gamificada.
2. THE Onboarding SHALL solicitar o nome da pessoa usuária por meio de um campo de texto que aceita de 1 a 50 caracteres após a remoção de espaços em branco no início e no fim (trim).
3. THE Onboarding SHALL solicitar o cargo atual por meio de um seletor com as opções "Estudante", "Dev Júnior", "Dev Pleno", "Dev Sênior", "Tech Lead", "Arquiteto" e "Outro".
4. THE Onboarding SHALL solicitar o nível de conhecimento por meio de botões visuais com ícone e descrição para as opções "Iniciante", "Intermediário" e "Avançado".
5. IF a pessoa usuária tenta concluir o Onboarding com o nome vazio ou contendo apenas espaços em branco após trim, sem selecionar o cargo ou sem selecionar o nível, THEN THE Onboarding SHALL impedir a conclusão, preservar os dados já preenchidos e exibir uma mensagem indicando quais campos obrigatórios estão pendentes.
6. WHEN a pessoa usuária conclui o Onboarding com nome (1 a 50 caracteres após trim), cargo e nível preenchidos, THE Onboarding SHALL exibir uma mensagem inspiradora personalizada que inclui o nome informado.
7. WHEN a mensagem inspiradora personalizada é exibida, THE Gerenciador_Estado SHALL gravar nome, cargo, nível e data de criação no `sessionStorage`.
8. WHEN o Onboarding é concluído, THE Plataforma SHALL transicionar para o Painel.
9. WHEN a Plataforma é aberta e o Gerenciador_Estado encontra dados de usuário válidos no `sessionStorage` — definidos como nome não vazio com 1 a 50 caracteres após trim, cargo dentre as opções definidas no critério 3 e nível dentre as opções definidas no critério 4 — THE Plataforma SHALL exibir o Painel sem apresentar o Onboarding.
10. IF a Plataforma é aberta e o Gerenciador_Estado encontra no `sessionStorage` dados em JSON válido porém com o nome, o cargo ou o nível ausentes ou fora das opções definidas, THEN THE Onboarding SHALL exibir a tela de boas-vindas gamificada.

### Requisito 2: Persistência de Estado na Sessão

**User Story:** Como pessoa usuária, quero que meu progresso seja mantido durante a sessão, para que eu não perca dados ao navegar entre telas.

#### Critérios de Aceitação

1. THE Gerenciador_Estado SHALL persistir o Estado_Sessao no `sessionStorage` como um objeto JSON com as chaves `user`, `progress`, `history`, `badges` e `reviewList`, onde `badges` contém no máximo 500 itens e `reviewList` contém no máximo 1000 itens.
2. THE Gerenciador_Estado SHALL estruturar a chave `user` com os campos `name`, `cargo`, `nivel` e `createdAt`, onde `name`, `cargo` e `nivel` contêm de 1 a 100 caracteres cada e `createdAt` é uma data no formato ISO 8601.
3. THE Gerenciador_Estado SHALL estruturar a chave `progress` com os campos `xp` (inteiro de 0 a 999.999.999), `level` (inteiro de 1 a 100), `streak` (inteiro de 0 a 3650), `lastStudyDate` (data no formato ISO 8601) e `modules`, onde `modules` mapeia o identificador de cada Modulo para os campos `completed` (booleano), `score` (inteiro de 0 a 100) e `lessons`.
4. THE Gerenciador_Estado SHALL estruturar a chave `history` com os campos `interviews`, `searches` e `errors`, onde cada coleção contém no máximo 1000 itens.
5. WHEN qualquer ação do usuário altera XP, nível, ofensiva, progresso de Modulo, histórico, conquistas ou Lista_Revisao, THE Gerenciador_Estado SHALL atualizar o Estado_Sessao em memória e regravá-lo no `sessionStorage` em até 500 milissegundos após a ação.
6. WHEN a pessoa usuária navega entre telas, THE Gerenciador_Estado SHALL carregar e restaurar o Estado_Sessao a partir do `sessionStorage` sem perda dos dados previamente persistidos.
7. IF a regravação do Estado_Sessao no `sessionStorage` falha por quota excedida ou indisponibilidade do armazenamento, THEN THE Gerenciador_Estado SHALL preservar o Estado_Sessao em memória e exibir uma mensagem de erro indicando a falha de persistência.
8. IF o Gerenciador_Estado encontra um Estado_Sessao com formato JSON inválido durante a leitura, THEN THE Gerenciador_Estado SHALL tratar a sessão como ausente e iniciar o Onboarding.

### Requisito 3: Painel Principal e Navegação

**User Story:** Como pessoa usuária, quero um painel central com navegação clara e meu status visível, para que eu acesse cada modo e acompanhe meu progresso.

#### Critérios de Aceitação

1. THE Painel SHALL exibir, no cabeçalho, o nome da pessoa usuária conforme registrado em `user.name` do Estado_Sessao, o valor numérico do XP total, a contagem da Ofensiva em dias e o título do Nivel atual.
2. THE Navegacao SHALL apresentar acesso aos itens "Jornada", "Entrevista", "Livre", "Revisão", "Progresso" e "Configurações".
3. WHEN a pessoa usuária seleciona um item da Navegacao, THE Plataforma SHALL exibir a tela correspondente ao item selecionado e marcar visualmente o item selecionado como ativo na Navegacao.
4. WHILE a largura da janela é igual ou superior a 768 pixels, THE Navegacao SHALL ser apresentada como barra lateral à esquerda.
5. WHILE a largura da janela é inferior a 768 pixels, THE Navegacao SHALL ser apresentada como barra de navegação inferior com ícones.
6. WHEN o XP total, o Nivel ou a Ofensiva são atualizados no Estado_Sessao, THE Painel SHALL atualizar os valores correspondentes no cabeçalho, sem recarregar a página, em até 1 segundo após a atualização.
7. THE Painel SHALL exibir, no cabeçalho, uma barra de progresso cujo preenchimento representa, em uma escala de 0 a 100 por cento, a proporção do XP acumulado entre o limiar do Nivel atual e o limiar do próximo Nivel.
8. WHEN o Painel é exibido após a conclusão do Onboarding ou após o carregamento de uma sessão existente, THE Plataforma SHALL apresentar a tela "Jornada" como tela inicial e marcá-la como item ativo na Navegacao.

### Requisito 4: Módulos de Conteúdo

**User Story:** Como pessoa usuária, quero módulos de conteúdo organizados por área e subtópicos, para que eu estude temas relevantes de entrevistas técnicas.

#### Critérios de Aceitação

1. THE Plataforma SHALL disponibilizar exatamente os 10 Modulos a seguir, e nenhum outro: "Fundamentos de Engenharia", "SRE & Confiabilidade", "Cloud & DevOps", "Sistemas Distribuídos", "DDD", "Integração & Mensageria", "Bancos de Dados", "Testes & Qualidade", "IA Aplicada" e "Comportamental & Liderança".
2. WHEN a pessoa usuária seleciona um Modulo, THE Plataforma SHALL apresentar exatamente os subtópicos definidos para aquele Modulo, na ordem listada, conforme o mapeamento: Fundamentos de Engenharia (OOP, Programação Funcional, Clean Code, SOLID, Design Patterns, Estruturas de Dados, Algoritmos, Complexidade); SRE & Confiabilidade (SLOs/SLIs, Error Budget, Observabilidade, Chaos Engineering, Disaster Recovery); Cloud & DevOps (IaC, CI/CD, Segurança, Kubernetes, Containers); Sistemas Distribuídos (CAP/PACELC, Consenso, Consistência, Saga, CQRS, Event Sourcing); DDD (Bounded Contexts, Aggregates, Domain Events, Repositórios, Context Mapping); Integração & Mensageria (Kafka, RabbitMQ, REST vs GraphQL vs gRPC, Circuit Breaker); Bancos de Dados (SQL vs NoSQL, Sharding, Caching, Migrations, ACID vs BASE); Testes & Qualidade (Pirâmide de testes, TDD, Contract Testing, Segurança de APIs, Autenticação/Autorização); IA Aplicada (RAG, Embeddings, Fine-tuning, Prompt Engineering, Vector DBs); Comportamental & Liderança (STAR method, cenários clássicos, liderança técnica).
3. THE Plataforma SHALL associar cada Modulo a um identificador único, usado como chave em `progress.modules` do Estado_Sessao, que permanece constante entre recarregamentos da página, sessões e operações de exportação e importação.

### Requisito 5: Modo Jornada

**User Story:** Como pessoa usuária, quero um modo guiado e progressivo com mapa visual, para que eu avance de forma estruturada conforme meu nível.

#### Critérios de Aceitação

1. THE Modo_Jornada SHALL exibir um mapa de nós conectados que representa a sequência ordenada de Licoes, atribuindo a cada nó exatamente um dos estados "bloqueado", "desbloqueado" ou "concluído", cada estado com um indicador visual distinto.
2. WHEN a pessoa usuária seleciona uma Licao cujo nó está no estado "desbloqueado" ou "concluído", THE Modo_Jornada SHALL solicitar ao Cliente_API uma definição prática atualizada do conceito com a ferramenta web_search ativa.
3. IF a pessoa usuária seleciona uma Licao cujo nó está no estado "bloqueado", THEN THE Modo_Jornada SHALL impedir o início da Licao, manter o nó no estado "bloqueado" e exibir uma mensagem indicando que a Licao anterior precisa ser concluída.
4. WHEN a definição é recebida do Cliente_API, THE Modo_Jornada SHALL apresentar a explicação por meio de cartões e exemplos de código.
5. WHEN a explicação é apresentada, THE Modo_Jornada SHALL apresentar entre 1 e 3 perguntas dos tipos múltipla escolha, verdadeiro/falso ou completar código.
6. WHEN a pessoa usuária responde uma pergunta corretamente, THE Modo_Jornada SHALL exibir feedback de acerto e solicitar a concessão de XP ao Sistema_Gamificacao.
7. IF a pessoa usuária responde uma pergunta incorretamente, THEN THE Modo_Jornada SHALL exibir uma explicação que apresente o motivo da resposta correta e uma dica de fixação relacionada ao conceito avaliado.
8. WHEN todas as perguntas apresentadas em uma Licao foram respondidas pela pessoa usuária, THE Modo_Jornada SHALL marcar a Licao como concluída no Estado_Sessao e atribuir o estado "concluído" ao nó correspondente.
9. WHEN uma Licao é marcada como concluída, THE Modo_Jornada SHALL atribuir o estado "desbloqueado" ao próximo nó da sequência de Licoes, caso exista um próximo nó.
10. WHILE o nível de conhecimento do usuário é "Iniciante" ou "Intermediário", THE Modo_Jornada SHALL manter bloqueado o acesso a cada Modulo que possua um Modulo anterior na sequência até que esse Modulo anterior tenha o campo `completed` igual a verdadeiro em `progress.modules` do Estado_Sessao.
11. WHERE o nível de conhecimento do usuário é "Avançado", THE Modo_Jornada SHALL permitir o início de Licoes de qualquer Modulo sem exigir que os Modulos anteriores tenham o campo `completed` igual a verdadeiro em `progress.modules` do Estado_Sessao.
12. THE Modo_Jornada SHALL apresentar todas as mensagens de feedback sem expressões que depreciem o desempenho da pessoa usuária e incluindo ao menos uma frase de incentivo à continuidade do estudo.

### Requisito 6: Modo Entrevista

**User Story:** Como pessoa usuária, quero simular uma entrevista técnica real com relatório final, para que eu pratique e identifique pontos de melhoria.

#### Critérios de Aceitação

1. THE Modo_Entrevista SHALL permitir que a pessoa usuária selecione a área a partir dos Modulos disponibilizados pela Plataforma, o nível ("Júnior", "Pleno", "Sênior" ou "Staff") e a duração (5, 10 ou 20 perguntas).
2. IF a pessoa usuária tenta iniciar a entrevista sem selecionar a área, sem selecionar o nível ou sem selecionar a duração, THEN THE Modo_Entrevista SHALL impedir o início da entrevista e exibir uma mensagem indicando as seleções obrigatórias pendentes.
3. WHEN a pessoa usuária inicia a entrevista, THE Modo_Entrevista SHALL solicitar ao Cliente_API a geração de uma quantidade de perguntas igual à duração selecionada (5, 10 ou 20 perguntas), apresentadas em sequência, com a ferramenta web_search ativa.
4. THE Modo_Entrevista SHALL apresentar perguntas dos tipos conceitual, baseada em cenário, design de sistema aberto e código nas linguagens Go, Python ou Java.
5. WHEN a pessoa usuária envia uma resposta aberta, THE Modo_Entrevista SHALL solicitar ao Cliente_API uma avaliação contendo uma nota inteira de 0 a 10, ao menos um ponto correto identificado e ao menos um ponto a melhorar.
6. WHEN a pessoa usuária responde uma pergunta de múltipla escolha, THE Modo_Entrevista SHALL exibir, em até 1 segundo, um feedback que indica se a alternativa escolhida está correta e qual é a alternativa correta.
7. WHEN a entrevista é concluída, THE Modo_Entrevista SHALL apresentar um relatório contendo ao menos um ponto forte, ao menos um ponto fraco, uma nota geral em escala de 0 a 10 e ao menos uma recomendação de estudo.
8. WHEN o relatório é apresentado, THE Gerenciador_Estado SHALL registrar em `history.interviews` no Estado_Sessao a área, o nível, a duração, a nota geral e a data da entrevista.

### Requisito 7: Modo Livre

**User Story:** Como pessoa usuária, quero explorar qualquer conceito técnico livremente, para que eu aprenda sob demanda sem pressão.

#### Critérios de Aceitação

1. THE Modo_Livre SHALL apresentar um campo de busca, com limite de 200 caracteres, para que a pessoa usuária informe um conceito técnico.
2. WHEN a pessoa usuária submete um conceito com 1 a 200 caracteres após a remoção dos espaços nas extremidades, THE Modo_Livre SHALL solicitar ao Cliente_API uma explicação contendo a definição do conceito, ao menos um exemplo prático e ao menos uma analogia, usando a ferramenta web_search.
3. THE Modo_Livre SHALL apresentar os botões de ação "Aprofundar", "Ver exemplo de código", "Como aparece em entrevistas" e "Comparar com X".
4. WHEN a pessoa usuária aciona o botão de adicionar à revisão e o conceito ainda não consta na Lista_Revisao, THE Gerenciador_Estado SHALL incluir o conceito na Lista_Revisao do Estado_Sessao.
5. WHEN uma busca é concluída, THE Gerenciador_Estado SHALL registrar o conceito buscado em `history.searches` no Estado_Sessao.
6. WHEN o Modo_Livre é exibido, THE Modo_Livre SHALL exibir o histórico das buscas da sessão atual em ordem cronológica decrescente, apresentando no máximo as 50 buscas mais recentes.
7. IF a pessoa usuária submete uma busca vazia ou composta apenas por espaços, THEN THE Modo_Livre SHALL impedir a chamada ao Cliente_API e exibir uma mensagem indicando que um conceito deve ser informado.
8. IF a pessoa usuária aciona o botão de adicionar à revisão para um conceito já presente na Lista_Revisao, THEN THE Modo_Livre SHALL manter a Lista_Revisao inalterada e exibir uma indicação de que o conceito já está na lista de revisão.

### Requisito 8: Modo Revisão

**User Story:** Como pessoa usuária, quero revisar automaticamente meus pontos fracos, para que eu reforce os tópicos em que tive desempenho baixo.

#### Critérios de Aceitação

1. WHEN a pessoa usuária acessa o Modo_Revisao, THE Modo_Revisao SHALL analisar o Estado_Sessao e classificar como tópico fraco todo tópico cuja taxa de acerto seja inferior a 60% OU cuja nota seja inferior a 6 na escala de 0 a 10.
2. WHEN a análise identifica 3 ou mais tópicos fracos, THE Modo_Revisao SHALL gerar um plano de revisão contendo de 3 a 5 tópicos, ordenados do menor para o maior desempenho.
3. WHEN um tópico do plano de revisão é iniciado, THE Modo_Revisao SHALL solicitar ao Cliente_API uma microlição com a ferramenta web_search ativa e apresentar exatamente 3 perguntas de fixação.
4. WHEN a pessoa usuária acessa o Modo_Revisao, THE Modo_Revisao SHALL apresentar os conceitos marcados como "preciso revisar" na Lista_Revisao antes de exibir o plano de revisão.
5. WHEN o plano de revisão é concluído, THE Modo_Revisao SHALL apresentar, para cada tópico revisado, a comparação entre a taxa de acerto registrada antes da revisão e a taxa de acerto registrada após a revisão.
6. IF a análise identifica 1 ou 2 tópicos fracos, THEN THE Modo_Revisao SHALL gerar um plano de revisão contendo todos os tópicos fracos identificados, ordenados do menor para o maior desempenho.
7. IF a análise não identifica nenhum tópico fraco, THEN THE Modo_Revisao SHALL apresentar uma mensagem indicando a ausência de tópicos para revisão e não gerar plano de revisão.

### Requisito 9: Sistema de Gamificação — XP e Níveis

**User Story:** Como pessoa usuária, quero ganhar XP e subir de nível, para que eu me sinta motivada a continuar estudando.

#### Critérios de Aceitação

1. WHEN a pessoa usuária responde uma pergunta corretamente, THE Sistema_Gamificacao SHALL adicionar 10 pontos de XP ao Estado_Sessao.
2. WHEN a pessoa usuária acerta uma pergunta na primeira tentativa, THE Sistema_Gamificacao SHALL adicionar 15 pontos de XP ao Estado_Sessao como bônus de perfeição.
3. WHEN a pessoa usuária conclui um Modulo, THE Sistema_Gamificacao SHALL adicionar 50 pontos de XP ao Estado_Sessao.
4. WHEN a pessoa usuária conclui uma entrevista, THE Sistema_Gamificacao SHALL adicionar entre 30 e 100 pontos de XP ao Estado_Sessao proporcionalmente à nota geral obtida.
5. WHEN a pessoa usuária atinge uma sequência de 3, 5 ou 10 acertos consecutivos, THE Sistema_Gamificacao SHALL aplicar um multiplicador de XP correspondente à sequência atingida.
6. THE Sistema_Gamificacao SHALL calcular o Nivel a partir do XP acumulado e atribuir um título temático ao Nivel, na progressão "Estagiário Curioso", "Dev Júnior", "Engenheiro Sênior", "Arquiteto de Sistemas" e "CTO Lendário".
7. WHEN o XP acumulado atinge o limiar de um novo Nivel, THE Sistema_Gamificacao SHALL atualizar o Nivel e seu título no Estado_Sessao.

### Requisito 10: Sistema de Gamificação — Conquistas e Ofensiva

**User Story:** Como pessoa usuária, quero conquistar distintivos e manter uma ofensiva diária, para que eu tenha metas recorrentes e reconhecimento.

#### Critérios de Aceitação

1. WHEN a pessoa usuária cumpre a condição de uma Conquista, THE Sistema_Gamificacao SHALL conceder a Conquista e registrá-la em `badges` no Estado_Sessao.
2. THE Sistema_Gamificacao SHALL disponibilizar as Conquistas "Primeira lição concluída", "Ofensiva de 7 dias", "Mestre em Sistemas Distribuídos", "100% no modo Entrevista" e "Coruja Noturna".
3. WHEN a pessoa usuária estuda em uma data posterior à data registrada em `lastStudyDate`, THE Sistema_Gamificacao SHALL incrementar a Ofensiva e atualizar `lastStudyDate` no Estado_Sessao.
4. IF a pessoa usuária realiza uma atividade de estudo após as 22h00 do horário local, THEN THE Sistema_Gamificacao SHALL conceder a Conquista "Coruja Noturna".
5. WHEN a pessoa usuária acessa a Plataforma e a Ofensiva está em risco de ser perdida por inatividade no dia corrente, THE Sistema_Gamificacao SHALL exibir um aviso motivacional para preservar a Ofensiva.

### Requisito 11: Tela de Progresso

**User Story:** Como pessoa usuária, quero visualizar meu progresso em gráficos e estatísticas, para que eu acompanhe minha evolução por área.

#### Critérios de Aceitação

1. THE Tela_Progresso SHALL apresentar um gráfico de radar com a proficiência por Modulo em uma escala de 0 a 100 por cento.
2. THE Tela_Progresso SHALL apresentar uma linha do tempo de atividade na forma de mapa de calor semanal.
3. THE Tela_Progresso SHALL apresentar o histórico de entrevistas simuladas com suas respectivas notas.
4. THE Tela_Progresso SHALL apresentar a lista de Conquistas obtidas e a lista de Conquistas ainda não obtidas.
5. THE Tela_Progresso SHALL apresentar as estatísticas de total de perguntas respondidas, taxa de acerto e tempo de estudo.

### Requisito 12: Exportar, Importar e Resetar Progresso

**User Story:** Como pessoa usuária, quero exportar, importar e resetar meu progresso, para que eu preserve ou retome meus dados entre sessões.

#### Critérios de Aceitação

1. WHEN a pessoa usuária aciona a exportação em "Configurações", THE Importador_Exportador SHALL serializar o Estado_Sessao em JSON e disponibilizar o download de um arquivo nomeado `progresso-[nome]-[data].json`.
2. WHEN a pessoa usuária seleciona um arquivo JSON para importação, THE Importador_Exportador SHALL solicitar confirmação antes de sobrescrever o Estado_Sessao atual.
3. WHEN a pessoa usuária confirma a importação, THE Importador_Exportador SHALL restaurar o Estado_Sessao completo a partir do arquivo e regravá-lo no `sessionStorage`.
4. IF o arquivo selecionado para importação não é um JSON válido com a estrutura esperada do Estado_Sessao, THEN THE Importador_Exportador SHALL rejeitar a importação e exibir uma mensagem de erro descritiva.
5. WHEN a pessoa usuária aciona o reset, THE Importador_Exportador SHALL solicitar dupla confirmação antes de prosseguir.
6. WHEN a pessoa usuária confirma o reset em ambas as etapas, THE Importador_Exportador SHALL apagar o Estado_Sessao do `sessionStorage`.
7. FOR ALL Estado_Sessao válido, a exportação seguida da importação SHALL restaurar um Estado_Sessao equivalente ao original (propriedade de ida e volta).

### Requisito 13: Integração com a API da Anthropic

**User Story:** Como pessoa usuária, quero conteúdo atualizado gerado pela API, para que minhas explicações e perguntas reflitam informações reais e recentes.

#### Critérios de Aceitação

1. WHEN o Cliente_API realiza uma chamada, THE Cliente_API SHALL enviar uma requisição `fetch` para `https://api.anthropic.com/v1/messages` com o modelo `claude-sonnet-4-20250514`, `max_tokens` igual a 1000 e o parâmetro `tools` contendo `{ type: "web_search_20250305", name: "web_search" }`.
2. WHEN a resposta da API é recebida, THE Cliente_API SHALL processar múltiplos Blocos_Conteudo dos tipos `text` e `tool_use`.
3. WHILE uma chamada à API está em andamento, THE Cliente_API SHALL exibir um estado de carregamento com indicador animado e mensagens motivacionais.
4. IF uma chamada à API falha ou retorna um erro, THEN THE Cliente_API SHALL exibir uma mensagem de erro amigável e permitir nova tentativa.
5. THE Cliente_API SHALL utilizar um prompt especializado distinto para cada modo (Modo_Jornada, Modo_Entrevista, Modo_Livre e Modo_Revisao).

### Requisito 14: Gerenciamento da Chave de API

**User Story:** Como pessoa usuária, quero fornecer minha chave de API de forma controlada, para que eu use os recursos de IA ciente dos riscos de segurança.

#### Critérios de Aceitação

1. WHEN a Plataforma precisa realizar a primeira chamada à API e nenhuma chave de API está disponível na sessão, THE Gerenciador_Chave SHALL solicitar à pessoa usuária a inserção da chave de API por meio de um campo dedicado.
2. THE Gerenciador_Chave SHALL exibir um aviso de segurança informando que a chave é usada diretamente no cliente e que essa abordagem expõe a chave no navegador.
3. THE Gerenciador_Chave SHALL armazenar a chave de API apenas em `sessionStorage`, mantendo-a fora do arquivo-fonte e fora de qualquer exportação de progresso.
4. WHEN a pessoa usuária exporta o progresso, THE Importador_Exportador SHALL excluir a chave de API do arquivo gerado.
5. WHERE a pessoa usuária opta por remover a chave em "Configurações", THE Gerenciador_Chave SHALL apagar a chave de API do `sessionStorage`.
6. THE Gerenciador_Chave SHALL transmitir a chave de API exclusivamente para o endpoint `https://api.anthropic.com/v1/messages`.

### Requisito 15: Design Visual e Microinterações

**User Story:** Como pessoa usuária, quero uma estética RPG tech imersiva com microinterações, para que o estudo seja envolvente e prazeroso.

#### Critérios de Aceitação

1. THE Plataforma SHALL aplicar o modo escuro por padrão com a paleta composta por azul-marinho profundo (#0a0e1a), ciano elétrico (#00d4ff), dourado (#ffd700) para XP e conquistas e vermelho coral para erros.
2. THE Plataforma SHALL aplicar as fontes do Google Fonts "Orbitron" ou "Space Mono" para títulos e indicadores de XP, e "Nunito" ou "Lexend" para o corpo do texto.
3. THE Plataforma SHALL carregar os ícones a partir do Lucide via CDN.
4. WHEN a pessoa usuária ganha XP, THE Plataforma SHALL exibir uma animação de número de XP flutuante.
5. IF a pessoa usuária responde uma pergunta incorretamente, THEN THE Plataforma SHALL aplicar uma animação sutil de tremor no elemento da resposta.
6. WHEN uma Conquista é concedida, THE Plataforma SHALL exibir uma animação de confetes ou partículas.
7. WHEN a pessoa usuária transiciona entre telas, THE Plataforma SHALL aplicar uma transição suave de deslizamento ou esmaecimento.

### Requisito 16: Responsividade Mobile-First

**User Story:** Como pessoa usuária em dispositivo móvel, quero uma interface adaptada à minha tela, para que eu estude confortavelmente em qualquer dispositivo.

#### Critérios de Aceitação

1. WHILE a largura da janela é inferior a 768 pixels, THE Plataforma SHALL empilhar os cartões verticalmente.
2. WHILE a largura da janela é inferior a 768 pixels, THE Plataforma SHALL aumentar o tamanho da fonte do corpo em relação ao tamanho usado em telas largas.
3. THE Plataforma SHALL dimensionar cada Alvo_Toque com no mínimo 44 pixels de largura e 44 pixels de altura.
