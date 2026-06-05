# Implementation Plan: Plataforma Gamificada de Aprendizado Técnico

## Overview

A implementação segue o princípio central do design: um **núcleo de lógica pura e testável** (validação de estado, XP/nível, ofensiva, conquistas, classificação de revisão, round-trip de export/import, parser e corpo de requisição da API) cercado por **camadas de efeito** (sessionStorage, fetch, DOM).

Linguagem: **JavaScript Vanilla (ES6+)** conforme o design. Para tornar o núcleo testável por PBT, cada módulo lógico é escrito como um módulo ES isolado em `src/`, importado nos testes (Vitest + fast-check). A entrega final é o arquivo único `index.html`, no qual o mesmo código é embutido inline (sem build step), conforme a tarefa de wiring.

Ordem geral: ferramentas e catálogos → núcleo puro com testes de propriedade → camadas de efeito (persistência, I/O de arquivo, API) → UI por tela → estética e microinterações → bootstrap, roteamento e embutimento no arquivo único.

## Tasks

- [ ] 1. Configurar projeto, ferramentas e catálogos de domínio
  - [x] 1.1 Inicializar estrutura e ferramentas de teste
    - Criar `package.json`, `vitest.config.js` (ambiente jsdom), adicionar `fast-check`, criar diretórios `src/`, `src/ui/` e `tests/`
    - Criar esqueleto do `index.html` em modo escuro com links CDN (Lucide e Google Fonts: Orbitron/Space Mono e Nunito/Lexend) e `<script type="module" src="src/main.js">`
    - Garantir que os testes rodem em execução única (`vitest run`), não em modo watch
    - _Requirements: 15.2, 15.3_

  - [ ] 1.2 Implementar catálogos e constantes de domínio (`src/catalog.js`)
    - Definir os 10 Modulos com `id` estável e subtópicos na ordem especificada
    - Definir a tabela de limiares de XP (`threshold(level)` monotônica, `threshold(1)=0`) e os títulos temáticos
    - Definir os degraus de multiplicador de sequência (limiares em 3, 5 e 10 acertos)
    - Definir o catálogo das 5 conquistas e os limiares de tópico fraco (taxa < 60% OU nota < 6)
    - _Requirements: 4.1, 4.2, 4.3, 9.5, 9.6, 10.2_

  - [ ]* 1.3 Escrever testes unitários dos catálogos
    - Verificar exatamente 10 módulos e a ordem dos subtópicos, as 5 conquistas e a monotonicidade estrita dos limiares de nível
    - _Requirements: 4.1, 4.2, 10.2_

- [ ] 2. Implementar Gerenciador_Estado (validação, normalização e persistência)
  - [ ] 2.1 Implementar validação e normalização puras de estado (`src/state.js`)
    - Implementar `validateState`, `isValidUser` e `createInitialState`
    - Aplicar schema (chaves `user`, `progress`, `history`, `badges`, `reviewList`), tipos, faixas e limites de coleção (`badges` ≤ 500, `reviewList` ≤ 1000, cada coleção de `history` ≤ 1000)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 1.2, 1.9, 1.10_

  - [ ]* 2.2 Escrever teste de propriedade para validação/normalização de estado
    - **Property 1: Validação e normalização de Estado_Sessao**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4**

  - [ ]* 2.3 Escrever teste de propriedade para validade de usuário no boot/onboarding
    - **Property 4: Validade de usuário no boot e no onboarding**
    - **Validates: Requirements 1.2, 1.5, 1.9, 1.10**

  - [ ] 2.4 Implementar persistência em sessionStorage com falha graciosa (`src/state.js`)
    - Implementar `load` (JSON inválido => tratar como ausente, sem lançar) e `save` (regravar em ≤ 500ms; quota excedida/indisponível => manter memória e retornar `SaveResult` de falha)
    - _Requirements: 2.5, 2.6, 2.7, 2.8_

  - [ ]* 2.5 Escrever testes de integração de load/save com sessionStorage mockado
    - Cobrir sucesso, quota excedida e JSON inválido na leitura
    - _Requirements: 2.5, 2.7, 2.8_

- [ ] 3. Implementar Sistema_Gamificacao — XP e níveis (`src/gamification.js`)
  - [ ] 3.1 Implementar cálculos de XP, multiplicador e nível
    - Implementar `baseXpFor`, `multiplierFor`, `awardXp` (inteiro, clamp [0, 999.999.999], sincronizar `level`), `levelForXp` e `levelProgressPercent`
    - XP de entrevista proporcional à nota no intervalo [30, 100]
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 3.7_

  - [ ]* 3.2 Escrever teste de propriedade para XP base por evento
    - **Property 6: XP base por tipo de evento**
    - **Validates: Requirements 9.1, 9.2, 9.3**

  - [ ]* 3.3 Escrever teste de propriedade para XP de entrevista proporcional
    - **Property 7: XP de entrevista proporcional à nota**
    - **Validates: Requirements 9.4**

  - [ ]* 3.4 Escrever teste de propriedade para multiplicador monotônico
    - **Property 8: Multiplicador de sequência monotônico**
    - **Validates: Requirements 9.5**

  - [ ]* 3.5 Escrever teste de propriedade para nível derivado do XP
    - **Property 9: Nível derivado do XP**
    - **Validates: Requirements 9.6, 9.7**

  - [ ]* 3.6 Escrever teste de propriedade para barra de progresso de nível
    - **Property 10: Barra de progresso de nível**
    - **Validates: Requirements 3.7**

- [ ] 4. Implementar Sistema_Gamificacao — ofensiva e conquistas (`src/gamification.js`)
  - [ ] 4.1 Implementar lógica de ofensiva e conquistas
    - Implementar `registerStudy` (granularidade de dia), `evaluateAchievements`, `grantBadges` (idempotente, sem duplicatas), decisão de "ofensiva em risco" e detecção de "Coruja Noturna" (hora local ≥ 22h)
    - _Requirements: 10.1, 10.3, 10.4, 10.5_

  - [ ]* 4.2 Escrever teste de propriedade para incremento de ofensiva por dia
    - **Property 11: Incremento de ofensiva por dia**
    - **Validates: Requirements 10.3**

  - [ ]* 4.3 Escrever teste de propriedade para aviso de ofensiva em risco
    - **Property 12: Aviso de ofensiva em risco**
    - **Validates: Requirements 10.5**

  - [ ]* 4.4 Escrever teste de propriedade para conquista Coruja Noturna
    - **Property 13: Concessão da conquista Coruja Noturna**
    - **Validates: Requirements 10.4**

  - [ ]* 4.5 Escrever teste de propriedade para idempotência de conquistas
    - **Property 14: Idempotência da concessão de conquistas**
    - **Validates: Requirements 10.1**

- [ ] 5. Checkpoint — Garantir que todos os testes passem
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Implementar Importador_Exportador (`src/io.js`)
  - [ ] 6.1 Implementar serialize/deserialize e exclusão da chave de API
    - Implementar `serialize` (EXCLUINDO a chave de API) e `deserialize` (parse + validação via `validateState`)
    - Garantir estabilidade dos ids de módulo no round-trip
    - _Requirements: 12.7, 12.3, 2.6, 4.3, 14.3, 14.4_

  - [ ]* 6.2 Escrever teste de propriedade para round-trip de export/import
    - **Property 2: Round-trip de exportação/importação**
    - **Validates: Requirements 12.7, 12.3, 2.6, 4.3**

  - [ ]* 6.3 Escrever teste de propriedade para rejeição de estado inválido
    - **Property 3: Rejeição de estado inválido na leitura e importação**
    - **Validates: Requirements 2.8, 12.4**

  - [ ]* 6.4 Escrever teste de propriedade para chave de API nunca serializada
    - **Property 31: Chave de API nunca é serializada**
    - **Validates: Requirements 14.3, 14.4**

  - [ ] 6.5 Implementar efeitos de arquivo (exportar, importar, resetar) (`src/io.js`)
    - `exportToFile` (`progresso-[nome]-[data].json`), `importFromFile` (confirmação + validação + regravação), `reset` (dupla confirmação + remoção)
    - _Requirements: 12.1, 12.2, 12.4, 12.5, 12.6_

  - [ ]* 6.6 Escrever testes unitários de nome de arquivo, fluxos de confirmação e rejeição de import inválido
    - _Requirements: 12.1, 12.2, 12.4, 12.5, 12.6_

- [ ] 7. Implementar lógica pura de revisão, histórico, busca e entrevista
  - [ ] 7.1 Implementar classificação de tópicos fracos e plano de revisão (`src/review.js`)
    - `classifyWeakTopic` (taxa < 60% OU nota < 6) e `buildReviewPlan` (vazio / 1–2 todos / 3–5 quando ≥ 3, ordenado do menor ao maior desempenho)
    - _Requirements: 8.1, 8.2, 8.6, 8.7_

  - [ ]* 7.2 Escrever teste de propriedade para classificação de tópico fraco
    - **Property 19: Classificação de tópico fraco**
    - **Validates: Requirements 8.1**

  - [ ]* 7.3 Escrever teste de propriedade para plano de revisão dimensionado e ordenado
    - **Property 20: Plano de revisão dimensionado e ordenado**
    - **Validates: Requirements 8.2, 8.6, 8.7**

  - [ ] 7.4 Implementar helpers de histórico e lista de revisão (`src/history.js`)
    - `addInterviewRecord`, `addSearchRecord` (preservar campos), `recentSearches` (ordem decrescente por data, máx. 50), `addReviewItem` (idempotente, sem duplicatas), aplicar limites de coleção
    - _Requirements: 6.8, 7.4, 7.5, 7.6, 7.8, 2.4_

  - [ ]* 7.5 Escrever teste de propriedade para idempotência da lista de revisão
    - **Property 15: Idempotência da adição à lista de revisão**
    - **Validates: Requirements 7.4, 7.8**

  - [ ]* 7.6 Escrever teste de propriedade para histórico de buscas ordenado e limitado
    - **Property 17: Histórico de buscas ordenado e limitado**
    - **Validates: Requirements 7.6**

  - [ ]* 7.7 Escrever teste de propriedade para preservação de campos no histórico
    - **Property 18: Registro de histórico preserva campos**
    - **Validates: Requirements 6.8, 7.5**

  - [ ] 7.8 Implementar validação de busca do Modo Livre (`src/free-logic.js`)
    - `validateSearch`: chamar API se e somente se o comprimento após trim estiver entre 1 e 200
    - _Requirements: 7.2, 7.7_

  - [ ]* 7.9 Escrever teste de propriedade para validação da busca no Modo Livre
    - **Property 16: Validação da busca no Modo Livre**
    - **Validates: Requirements 7.2, 7.7**

  - [ ] 7.10 Implementar lógica pura de entrevista (`src/interview-logic.js`)
    - `validateInterviewConfig` + contagem de perguntas (5/10/20), `evaluateMultipleChoice`, `validateEvaluation` (nota 0–10, ≥1 acerto, ≥1 melhoria), `validateReport` (≥1 forte, ≥1 fraco, nota 0–10, ≥1 recomendação)
    - _Requirements: 6.2, 6.3, 6.5, 6.6, 6.7_

  - [ ]* 7.11 Escrever teste de propriedade para feedback de múltipla escolha
    - **Property 25: Feedback de múltipla escolha correto**
    - **Validates: Requirements 6.6**

  - [ ]* 7.12 Escrever teste de propriedade para shape de avaliações e relatórios
    - **Property 26: Validação de shape das avaliações e relatórios**
    - **Validates: Requirements 6.5, 6.7**

  - [ ]* 7.13 Escrever teste de propriedade para quantidade de perguntas e bloqueio
    - **Property 27: Quantidade de perguntas e bloqueio da entrevista**
    - **Validates: Requirements 6.2, 6.3**

- [ ] 8. Implementar lógica pura da jornada (`src/journey.js`)
  - [ ] 8.1 Implementar estados de nó e gating
    - `computeNodeState` (bloqueado/desbloqueado/concluído, estado único), guarda `startLesson`, `completeLesson` (+ desbloqueio do próximo nó), gating de módulos por nível de conhecimento
    - _Requirements: 5.1, 5.3, 5.8, 5.9, 5.10, 5.11_

  - [ ]* 8.2 Escrever teste de propriedade para estado único de nó
    - **Property 21: Estado único de cada nó da jornada**
    - **Validates: Requirements 5.1**

  - [ ]* 8.3 Escrever teste de propriedade para desbloqueio ao concluir lição
    - **Property 22: Conclusão de lição desbloqueia o próximo nó**
    - **Validates: Requirements 5.8, 5.9**

  - [ ]* 8.4 Escrever teste de propriedade para lição bloqueada não iniciar
    - **Property 23: Lição bloqueada não inicia**
    - **Validates: Requirements 5.3**

  - [ ]* 8.5 Escrever teste de propriedade para gating de módulos por nível
    - **Property 24: Gating de módulos por nível de conhecimento**
    - **Validates: Requirements 5.10, 5.11**

- [ ] 9. Implementar catálogos determinísticos de mensagens (`src/messages.js`)
  - [ ] 9.1 Implementar mensagem inspiradora e catálogo de feedback da jornada
    - `inspiringMessage(name)` deve conter o nome; feedback da jornada sem termos depreciativos e com ao menos uma frase de incentivo
    - _Requirements: 1.6, 5.12_

  - [ ]* 9.2 Escrever teste de propriedade para mensagem inspiradora conter o nome
    - **Property 5: Mensagem inspiradora contém o nome**
    - **Validates: Requirements 1.6**

  - [ ]* 9.3 Escrever teste de propriedade para feedback da jornada encorajador
    - **Property 32: Feedback da jornada é encorajador**
    - **Validates: Requirements 5.12**

- [ ] 10. Checkpoint — Garantir que todos os testes passem
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Implementar Cliente_API e Gerenciador_Chave
  - [ ] 11.1 Implementar construtores de prompt especializados (`src/prompts.js`)
    - Prompts não vazios e mutuamente distintos para Jornada, Entrevista, Livre e Revisão
    - _Requirements: 13.5_

  - [ ]* 11.2 Escrever teste de propriedade para prompts distintos por modo
    - **Property 30: Prompts especializados distintos por modo**
    - **Validates: Requirements 13.5**

  - [ ] 11.3 Implementar corpo de requisição e parser de conteúdo (`src/api.js`)
    - `buildRequestBody` (`model=claude-sonnet-4-20250514`, `max_tokens=1000`, `tools=[web_search_20250305]`, cabeçalho `anthropic-dangerous-direct-browser-access`)
    - `parseContentBlocks` tolerante a `text`, `server_tool_use`, `web_search_tool_result` e tipos desconhecidos, sem lançar
    - _Requirements: 13.1, 13.2_

  - [ ]* 11.4 Escrever teste de propriedade para corpo da requisição à API
    - **Property 28: Corpo da requisição à API**
    - **Validates: Requirements 13.1**

  - [ ]* 11.5 Escrever teste de propriedade para parser de blocos de conteúdo
    - **Property 29: Parser de blocos de conteúdo robusto**
    - **Validates: Requirements 13.2**

  - [ ] 11.6 Implementar Gerenciador_Chave (`src/keys.js`)
    - `getKey`/`setKey`/`clearKey`/`hasKey` em sessionStorage; chave transmitida exclusivamente ao endpoint da Anthropic
    - _Requirements: 14.1, 14.3, 14.5, 14.6_

  - [ ] 11.7 Implementar chamada do Cliente_API com loading, erro e retry (`src/api.js`)
    - `call(mode, prompt)`: verificar chave, `fetch`, estado de carregamento, registrar `ErrorRecord` em `history.errors` em falha, oferecer nova tentativa
    - _Requirements: 13.1, 13.3, 13.4, 14.1, 14.2, 14.6_

  - [ ]* 11.8 Escrever testes de integração do Cliente_API com fetch mockado
    - Sucesso (blocos variados), erro HTTP, timeout, retry e destino == endpoint da Anthropic
    - _Requirements: 13.3, 13.4, 14.6, 6.4_

- [ ] 12. Checkpoint — Garantir que todos os testes passem
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Implementar telas de UI
  - [ ] 13.1 Implementar Onboarding (`src/ui/onboarding.js`)
    - Tela de boas-vindas, coleta de nome/cargo/nível, bloqueio com mensagem de pendências, mensagem inspiradora, persistência e transição ao Painel
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.10_

  - [ ]* 13.2 Escrever testes unitários do Onboarding (jsdom)
    - Validação de campos, persistência e transição
    - _Requirements: 1.5, 1.7, 1.8_

  - [ ] 13.3 Implementar Painel e Navegação (`src/ui/dashboard.js`)
    - Cabeçalho (nome, XP, ofensiva, título, barra de progresso), navegação lateral/inferior, item ativo, tela inicial Jornada, atualização ao vivo, aviso de ofensiva em risco
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 10.5_

  - [ ]* 13.4 Escrever testes unitários do Painel/Navegação (jsdom, breakpoint 768px)
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.8_

  - [ ] 13.5 Implementar Modo_Jornada (`src/ui/journey.js`)
    - Mapa de nós, requisição de definição via Cliente_API, cartões/exemplos de código, 1–3 perguntas, feedback de acerto + XP, explicação no erro, mensagens encorajadoras
    - _Requirements: 5.2, 5.4, 5.5, 5.6, 5.7, 5.12_

  - [ ]* 13.6 Escrever testes unitários do Modo_Jornada
    - _Requirements: 5.4, 5.5, 5.7_

  - [ ] 13.7 Implementar Modo_Entrevista (`src/ui/interview.js`)
    - Seleção (área/nível/duração), perguntas em sequência e tipos, avaliação aberta, feedback de múltipla escolha, relatório final, registro em histórico
    - _Requirements: 6.1, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_

  - [ ]* 13.8 Escrever testes unitários do Modo_Entrevista
    - _Requirements: 6.1, 6.6, 6.7_

  - [ ] 13.9 Implementar Modo_Livre (`src/ui/free.js`)
    - Campo de busca (200 caracteres), botões de ação, exibição de histórico (≤ 50, decrescente), adicionar à revisão
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.6, 7.8_

  - [ ]* 13.10 Escrever testes unitários do Modo_Livre
    - _Requirements: 7.1, 7.3, 7.6_

  - [ ] 13.11 Implementar Modo_Revisao (`src/ui/review.js`)
    - Exibir lista de revisão antes do plano, microlição via Cliente_API com 3 perguntas, comparação antes/depois
    - _Requirements: 8.3, 8.4, 8.5, 8.7_

  - [ ]* 13.12 Escrever testes unitários do Modo_Revisao
    - _Requirements: 8.4, 8.7_

  - [ ] 13.13 Implementar Tela_Progresso (`src/ui/progress.js`)
    - Radar de proficiência (SVG/Canvas), heatmap semanal, histórico de entrevistas, conquistas obtidas/não obtidas, estatísticas
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_

  - [ ]* 13.14 Escrever testes unitários da Tela_Progresso
    - _Requirements: 11.3, 11.4, 11.5_

  - [ ] 13.15 Implementar Configurações (`src/ui/settings.js`)
    - Exportar/importar/resetar, gerenciar chave de API com aviso de segurança e remoção
    - _Requirements: 12.1, 12.2, 12.5, 14.1, 14.2, 14.5_

  - [ ]* 13.16 Escrever testes unitários de Configurações
    - _Requirements: 12.2, 12.5, 14.2_

- [ ] 14. Implementar estética e microinterações
  - [ ] 14.1 Implementar tema e estilos responsivos (`src/styles.css`)
    - Paleta em modo escuro, fontes, empilhamento mobile-first, ampliação da fonte do corpo, alvos de toque ≥ 44×44px, breakpoint 768px
    - _Requirements: 15.1, 15.2, 16.1, 16.2, 16.3_

  - [ ] 14.2 Implementar animações de microinteração (`src/ui/animations.js`)
    - XP flutuante, tremor no erro, confetes em conquistas, transições de tela
    - _Requirements: 15.4, 15.5, 15.6, 15.7_

  - [ ]* 14.3 Escrever testes de presença de classes de estilo e hooks de animação
    - _Requirements: 15.1, 16.3_

- [ ] 15. Integração e wiring
  - [ ] 15.1 Implementar bootstrap e roteamento da aplicação (`src/main.js`)
    - Fluxo de inicialização (load => Onboarding/Painel), roteamento entre telas, conectar núcleo, UI e API, aviso de ofensiva ao abrir, persistir após mudanças de estado
    - _Requirements: 1.1, 1.9, 2.5, 2.6, 3.3, 3.6, 10.5, 13.3_

  - [ ] 15.2 Embutir módulos e assets no arquivo único `index.html`
    - Inserir inline o conteúdo de `src/**/*.js` e `src/styles.css`, manter links CDN, garantir funcionamento sem build step
    - _Requirements: 15.2, 15.3_

  - [ ]* 15.3 Escrever teste de integração do fluxo de boot e navegação (jsdom)
    - Estado válido/ inválido/ ausente e troca de telas
    - _Requirements: 1.1, 1.9, 1.10, 3.3, 3.8_

- [ ] 16. Checkpoint final — Garantir que todos os testes passem
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tarefas marcadas com `*` são opcionais (testes) e podem ser puladas para um MVP mais rápido; não serão implementadas automaticamente durante a execução.
- Cada tarefa referencia requisitos específicos para rastreabilidade; cada uma das 32 propriedades de corretude vira um único teste de propriedade (mínimo 100 iterações com `fast-check`).
- Os testes de propriedade ficam próximos da implementação que validam, para detectar erros cedo.
- Os checkpoints garantem validação incremental.
- O núcleo puro é desenvolvido como módulos ES em `src/` (testáveis isoladamente) e, ao final, embutido inline no arquivo único `index.html` sem build step.
- Comandos de teste devem usar execução única (`vitest run`), nunca modo watch.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1", "3.1", "7.1", "7.4", "7.8", "7.10", "8.1", "9.1", "11.1", "11.3", "11.6", "14.1", "14.2"] },
    { "id": 3, "tasks": ["2.4", "4.1", "6.1", "11.7", "1.3", "2.2", "2.3", "3.2", "3.3", "3.4", "3.5", "3.6", "7.2", "7.3", "7.5", "7.6", "7.7", "7.9", "7.11", "7.12", "7.13", "8.2", "8.3", "8.4", "8.5", "9.2", "9.3", "11.2", "11.4", "11.5"] },
    { "id": 4, "tasks": ["2.5", "4.2", "4.3", "4.4", "4.5", "6.5", "6.2", "6.3", "6.4", "11.8", "13.1", "13.3", "13.5", "13.7", "13.9", "13.11", "13.13"] },
    { "id": 5, "tasks": ["13.15", "6.6", "14.3", "13.2", "13.4", "13.6", "13.8", "13.10", "13.12", "13.14"] },
    { "id": 6, "tasks": ["13.16", "15.1"] },
    { "id": 7, "tasks": ["15.2", "15.3"] }
  ]
}
```
