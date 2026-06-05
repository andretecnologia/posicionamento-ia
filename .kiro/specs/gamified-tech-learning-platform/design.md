# Documento de Design

## Overview

A plataforma é uma aplicação web de **arquivo único** (`index.html`) que combina HTML5, CSS3 e JavaScript Vanilla (ES6+), sem build step, sem framework e sem backend próprio. Todo o estado vive no navegador (`sessionStorage`) e o enriquecimento de conteúdo é feito por chamadas diretas à API da Anthropic a partir do cliente.

O design organiza o código em torno de um **núcleo de estado puro e testável** (cálculos de XP, nível, ofensiva, validação de estado, classificação de tópicos fracos, round-trip de exportação/importação) cercado por **camadas de efeito colateral** (renderização de UI, `sessionStorage`, `fetch`). Essa separação é deliberada: a lógica de negócio é implementada como funções puras para que possa ser validada com testes baseados em propriedades (PBT), enquanto a UI e a I/O ficam isoladas e são validadas com testes de exemplo e mocks.

Princípios que guiam o design:

- **Lógica pura no centro**: o `Sistema_Gamificacao`, o `Gerenciador_Estado` (validação/normalização) e o `Importador_Exportador` (serialização) não tocam diretamente no DOM nem no `sessionStorage`; recebem e devolvem dados.
- **Efeitos nas bordas**: persistência, `fetch` e DOM são adaptadores finos que chamam o núcleo.
- **Estado único como fonte da verdade**: um único objeto `Estado_Sessao` em memória, espelhado no `sessionStorage`.
- **Falha graciosa**: erros de API, de persistência e de importação nunca derrubam a aplicação; degradam para mensagens amigáveis e mantêm o estado em memória.
- **Segurança da chave de API**: a chave nunca é escrita no arquivo-fonte nem incluída em exportações; vive apenas em `sessionStorage` e só trafega para o endpoint da Anthropic.

> Observação de pesquisa: chamadas diretas do navegador à API da Anthropic exigem o cabeçalho `anthropic-dangerous-direct-browser-access: true` para satisfazer o CORS ([Anthropic habilitou CORS para uso client-side](https://simonwillison.net/2024/aug/23/anthropic-dangerous-direct-browser-access/)). Isso expõe a chave no navegador — risco assumido e comunicado pelo `Gerenciador_Chave` (Requisito 14). A ferramenta `web_search` é um *server tool*: a resposta inclui blocos `server_tool_use` e `web_search_tool_result` além de blocos `text` ([documentação de ferramentas da Anthropic](https://docs.anthropic.com/en/docs/agents-and-tools/)). O parser de resposta tolera todos os tipos de bloco. Conteúdo reformulado para conformidade com licenciamento.

## Architecture

### Visão em camadas

```mermaid
graph TD
    subgraph UI["Camada de UI (efeitos no DOM)"]
        OB[Onboarding]
        PN[Painel + Navegacao]
        MJ[Modo_Jornada]
        ME[Modo_Entrevista]
        ML[Modo_Livre]
        MR[Modo_Revisao]
        TP[Tela_Progresso]
        CFG[Configuracoes]
    end

    subgraph CORE["Núcleo de lógica pura (testável por PBT)"]
        GS[Gerenciador_Estado: validação/normalização]
        SG[Sistema_Gamificacao: XP, nível, ofensiva, conquistas]
        RV[Logica de Revisão: classificação de tópicos fracos]
        IE[Importador_Exportador: serialize/parse/validate]
    end

    subgraph IO["Camada de efeitos (bordas)"]
        SS[(sessionStorage)]
        API[Cliente_API + Gerenciador_Chave]
        DL[Download/Upload de arquivo JSON]
    end

    UI --> CORE
    CORE --> GS
    GS <--> SS
    IE <--> DL
    UI --> API
    API <-->|fetch| ANT[(api.anthropic.com)]
    API --> KEY[(sessionStorage: apiKey)]
```

### Fluxo de inicialização

```mermaid
flowchart TD
    START([Plataforma abre]) --> LOAD{Lê sessionStorage}
    LOAD -->|ausente| ONB[Exibe Onboarding]
    LOAD -->|JSON inválido| ONB
    LOAD -->|JSON válido| VAL{user válido?\n nome 1-50 trim,\n cargo e nível nas opções}
    VAL -->|não| ONB
    VAL -->|sim| DASH[Exibe Painel\n tela inicial = Jornada]
    ONB --> FILL[Coleta nome/cargo/nível]
    FILL --> OK{Campos válidos?}
    OK -->|não| FILL
    OK -->|sim| MSG[Mensagem inspiradora com o nome]
    MSG --> PERSIST[Grava user no sessionStorage]
    PERSIST --> DASH
```

### Fluxo de chamada à API com web_search

```mermaid
sequenceDiagram
    participant M as Modo (Jornada/Entrevista/Livre/Revisão)
    participant API as Cliente_API
    participant KEY as Gerenciador_Chave
    participant ANT as api.anthropic.com

    M->>API: requisitar conteúdo (prompt especializado por modo)
    API->>KEY: obter chave da sessão
    alt chave ausente
        KEY-->>M: solicitar chave (com aviso de segurança)
    else chave presente
        API->>ANT: POST /v1/messages (model, max_tokens=1000,\n tools=[web_search_20250305], header browser-access)
        Note over API,ANT: exibe loading animado + mensagens motivacionais
        alt sucesso
            ANT-->>API: content[] (text, server_tool_use, web_search_tool_result)
            API->>API: extrair texto util dos blocos
            API-->>M: conteúdo processado
        else erro/timeout
            ANT-->>API: erro
            API-->>M: mensagem amigável + opção de nova tentativa
        end
    end
```

### Decisões de arquitetura e justificativas

- **Arquivo único sem framework**: requisito explícito (HTML5 + CSS3 + JS Vanilla). Os "componentes" são módulos lógicos dentro de um mesmo arquivo, organizados por convenção (namespaces/objetos), não por arquivos separados.
- **`sessionStorage` em vez de `localStorage`**: requisito explícito (Requisito 2). O estado dura a sessão da aba.
- **Núcleo puro separado da UI**: permite PBT real (XP, nível, ofensiva, round-trip de estado) sem precisar de DOM. Em testes, o núcleo é importado isoladamente; em produção, o mesmo código roda inline.
- **Gráficos**: o radar (Requisito 11.1) e o heatmap (Requisito 11.2) serão desenhados com SVG/Canvas nativo para manter "arquivo único" sem dependências de build. Lucide (ícones) e Google Fonts entram via CDN, conforme Requisito 15.
- **Validação na fronteira de leitura**: todo dado vindo do `sessionStorage` ou de import é validado/normalizado antes de virar `Estado_Sessao` confiável.

## Components and Interfaces

A seguir, as interfaces lógicas. Assinaturas em pseudo-TypeScript para clareza; a implementação é em JS Vanilla.

### Gerenciador_Estado

Responsável por ler, validar, normalizar, atualizar e persistir o `Estado_Sessao`. A validação e a normalização são **puras**; apenas `load`/`save` tocam `sessionStorage`.

```typescript
const STORAGE_KEY = "gtlp.session";
const API_KEY_STORAGE = "gtlp.apiKey"; // separado do estado, nunca exportado

interface GerenciadorEstado {
  // PURO: valida e normaliza um objeto bruto em um Estado_Sessao confiável.
  // Retorna { ok: true, state } ou { ok: false, reason }.
  validateState(raw: unknown): ValidationResult<EstadoSessao>;

  // PURO: valida apenas a sub-chave user (usado no boot).
  isValidUser(raw: unknown): boolean;

  // PURO: cria um Estado_Sessao inicial a partir dos dados de onboarding.
  createInitialState(user: UserInput, now: ISODate): EstadoSessao;

  // EFEITO: lê do sessionStorage; JSON inválido => trata como ausente.
  load(): EstadoSessao | null;

  // EFEITO: serializa e grava no sessionStorage em <= 500ms da ação.
  // Em falha de quota/indisponibilidade => mantém memória e sinaliza erro.
  save(state: EstadoSessao): SaveResult;
}
```

### Sistema_Gamificacao

Núcleo puro de XP, nível, ofensiva, multiplicadores e conquistas. Nenhuma função aqui toca DOM ou storage; todas recebem estado/insumos e devolvem um novo estado/efeito declarativo.

```typescript
type XpEvent =
  | { kind: "correct" }                    // +10
  | { kind: "perfectFirstTry" }            // +15 (bônus de perfeição)
  | { kind: "moduleCompleted" }            // +50
  | { kind: "interviewCompleted"; score0to10: number }; // 30..100 proporcional

interface SistemaGamificacao {
  // PURO: aplica multiplicador por sequência (3/5/10 acertos consecutivos).
  multiplierFor(consecutiveCorrect: number): number;

  // PURO: XP base do evento (antes de multiplicador).
  baseXpFor(event: XpEvent): number;

  // PURO: XP final concedido = baseXp * multiplicador, inteiro, clamp [0, 999_999_999].
  awardXp(state: EstadoSessao, event: XpEvent, consecutiveCorrect: number): EstadoSessao;

  // PURO: nível (1..100) e título temático a partir do XP acumulado.
  levelForXp(xp: number): { level: number; title: LevelTitle };

  // PURO: progresso 0..100 entre o limiar do nível atual e o do próximo.
  levelProgressPercent(xp: number): number;

  // PURO: atualiza ofensiva ao estudar; só incrementa se a data é posterior
  // (em granularidade de dia) a lastStudyDate. Atualiza lastStudyDate.
  registerStudy(state: EstadoSessao, now: ISODate): EstadoSessao;

  // PURO: avalia condições e devolve as conquistas que devem ser concedidas.
  evaluateAchievements(state: EstadoSessao, ctx: AchievementContext): BadgeId[];

  // PURO: concede conquistas idempotentemente (sem duplicar badges existentes).
  grantBadges(state: EstadoSessao, badges: BadgeId[]): EstadoSessao;
}
```

Faixas de nível (limiares de XP) e títulos são definidos em uma tabela monotônica crescente (ver Data Models). `levelForXp` é a inversa da tabela de limiares; `levelProgressPercent` usa os limiares do nível atual e do próximo.

### Importador_Exportador

```typescript
interface ImportadorExportador {
  // PURO: serializa o Estado_Sessao em JSON, EXCLUINDO a chave de API.
  serialize(state: EstadoSessao): string;

  // PURO: parseia + valida estrutura; rejeita JSON inválido ou fora do schema.
  deserialize(json: string): ValidationResult<EstadoSessao>;

  // EFEITO: dispara download de progresso-[nome]-[data].json.
  exportToFile(state: EstadoSessao): void;

  // EFEITO: lê arquivo, pede confirmação, valida e regrava no sessionStorage.
  importFromFile(file: File): Promise<ValidationResult<EstadoSessao>>;

  // EFEITO: dupla confirmação e remoção do Estado_Sessao do sessionStorage.
  reset(): void;
}
```

### Cliente_API e Gerenciador_Chave

```typescript
const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-sonnet-4-20250514";

interface ClienteAPI {
  // EFEITO: monta requisição e chama fetch; processa blocos de conteúdo.
  call(mode: Mode, prompt: PromptPayload): Promise<ApiResult>;

  // PURO: extrai o texto/estruturas úteis dos múltiplos blocos de content[].
  // Tolera text, server_tool_use e web_search_tool_result.
  parseContentBlocks(content: ContentBlock[]): ParsedResponse;

  // PURO: monta o corpo da requisição com tools=[web_search_20250305].
  buildRequestBody(mode: Mode, prompt: PromptPayload): RequestBody;
}

interface GerenciadorChave {
  getKey(): string | null;          // EFEITO: lê de sessionStorage
  setKey(key: string): void;        // EFEITO: grava em sessionStorage
  clearKey(): void;                 // EFEITO: remove de sessionStorage
  hasKey(): boolean;
}
```

`buildRequestBody` sempre inclui `max_tokens: 1000`, o `model` fixo e `tools: [{ type: "web_search_20250305", name: "web_search" }]`. Cada modo fornece um `system`/`prompt` especializado (Requisito 13.5).

### Componentes de UI

| Componente | Responsabilidade | Principais entradas/saídas |
|---|---|---|
| Onboarding | Coleta e valida nome/cargo/nível; mensagem inspiradora | escreve `user` via Gerenciador_Estado |
| Painel + Navegacao | Cabeçalho (nome, XP, ofensiva, título, barra de progresso); navegação lateral/inferior responsiva | lê `progress`; navega entre telas |
| Modo_Jornada | Mapa de nós (bloqueado/desbloqueado/concluído); lições, perguntas, feedback | chama Cliente_API; atualiza progresso/XP |
| Modo_Entrevista | Seleção área/nível/duração; perguntas; relatório final | chama Cliente_API; grava `history.interviews` |
| Modo_Livre | Busca de conceito; ações; histórico; adicionar à revisão | chama Cliente_API; grava `history.searches`, `reviewList` |
| Modo_Revisao | Classifica tópicos fracos; plano de revisão; microlições | lê estado; chama Cliente_API |
| Tela_Progresso | Radar, heatmap, histórico, conquistas, estatísticas | lê estado (somente leitura) |
| Configuracoes | Exportar/importar/resetar; gerenciar chave de API | Importador_Exportador, Gerenciador_Chave |

### Layout responsivo (breakpoint 768px)

```mermaid
graph LR
    W[Largura da janela] -->|>= 768px| D[Sidebar à esquerda\n cartões em grade\n fonte base]
    W -->|< 768px| M[Barra inferior com ícones\n cartões empilhados\n fonte do corpo ampliada\n alvos de toque >= 44x44px]
```

## Data Models

### Estado_Sessao (schema persistido)

```typescript
interface EstadoSessao {
  user: {
    name: string;        // 1..50 após trim no onboarding; 1..100 no schema persistido
    cargo: Cargo;        // uma das opções definidas
    nivel: Nivel;        // "Iniciante" | "Intermediário" | "Avançado"
    createdAt: ISODate;  // ISO 8601
  };
  progress: {
    xp: number;          // inteiro 0..999_999_999
    level: number;       // inteiro 1..100
    streak: number;      // inteiro 0..3650
    lastStudyDate: ISODate;
    modules: {
      [moduleId: string]: {
        completed: boolean;
        score: number;   // inteiro 0..100
        lessons: {
          [lessonId: string]: {
            completed: boolean;
            correct: number;   // acertos acumulados
            total: number;     // perguntas respondidas
          };
        };
      };
    };
  };
  history: {
    interviews: InterviewRecord[]; // <= 1000
    searches: SearchRecord[];      // <= 1000
    errors: ErrorRecord[];         // <= 1000
  };
  badges: BadgeId[];     // <= 500, sem duplicatas
  reviewList: string[];  // <= 1000, sem duplicatas (conceitos)
}

interface InterviewRecord {
  area: string;          // id de Modulo
  nivel: "Júnior" | "Pleno" | "Sênior" | "Staff";
  duration: 5 | 10 | 20;
  score: number;         // 0..10
  date: ISODate;
}

interface SearchRecord { concept: string; date: ISODate; }
interface ErrorRecord  { context: string; message: string; date: ISODate; }

type Cargo =
  | "Estudante" | "Dev Júnior" | "Dev Pleno" | "Dev Sênior"
  | "Tech Lead" | "Arquiteto" | "Outro";
type Nivel = "Iniciante" | "Intermediário" | "Avançado";
type ISODate = string;
```

> Nota: a chave de API **não** faz parte de `EstadoSessao`. Ela é guardada sob uma chave separada de `sessionStorage` (`gtlp.apiKey`) e nunca é serializada por `serialize()`.

### Catálogo de Módulos (fixo, 10 módulos)

Cada módulo tem um `id` estável (slug) usado como chave em `progress.modules`, constante entre recarregamentos, sessões e import/export (Requisito 4.3). A ordem define a sequência de desbloqueio.

| Ordem | id (estável) | Nome | Subtópicos (na ordem) |
|---|---|---|---|
| 1 | `fundamentos` | Fundamentos de Engenharia | OOP, Programação Funcional, Clean Code, SOLID, Design Patterns, Estruturas de Dados, Algoritmos, Complexidade |
| 2 | `sre` | SRE & Confiabilidade | SLOs/SLIs, Error Budget, Observabilidade, Chaos Engineering, Disaster Recovery |
| 3 | `cloud-devops` | Cloud & DevOps | IaC, CI/CD, Segurança, Kubernetes, Containers |
| 4 | `distribuidos` | Sistemas Distribuídos | CAP/PACELC, Consenso, Consistência, Saga, CQRS, Event Sourcing |
| 5 | `ddd` | DDD | Bounded Contexts, Aggregates, Domain Events, Repositórios, Context Mapping |
| 6 | `mensageria` | Integração & Mensageria | Kafka, RabbitMQ, REST vs GraphQL vs gRPC, Circuit Breaker |
| 7 | `bancos-dados` | Bancos de Dados | SQL vs NoSQL, Sharding, Caching, Migrations, ACID vs BASE |
| 8 | `testes` | Testes & Qualidade | Pirâmide de testes, TDD, Contract Testing, Segurança de APIs, Autenticação/Autorização |
| 9 | `ia-aplicada` | IA Aplicada | RAG, Embeddings, Fine-tuning, Prompt Engineering, Vector DBs |
| 10 | `comportamental` | Comportamental & Liderança | STAR method, cenários clássicos, liderança técnica |

### Tabela de Níveis (limiares de XP monotônicos)

`levelForXp(xp)` mapeia XP para nível (1..100). Os títulos temáticos são distribuídos em faixas crescentes de XP. A tabela de limiares é monotônica estritamente crescente, garantindo que mais XP nunca resulte em nível menor.

| Faixa de nível | Título temático |
|---|---|
| inicial | Estagiário Curioso |
| ↑ | Dev Júnior |
| ↑ | Engenheiro Sênior |
| ↑ | Arquiteto de Sistemas |
| topo | CTO Lendário |

Limiares concretos: `threshold(level)` é uma função crescente (ex.: progressão quadrática/escalonada) com `threshold(1) = 0`. `levelForXp` retorna o maior `level` cujo `threshold(level) <= xp`, com clamp em 100.

### Multiplicadores de sequência

| Acertos consecutivos | Multiplicador |
|---|---|
| < 3 | 1.0x |
| 3 a 4 | aplicado conforme sequência atingida (ex.: 1.5x) |
| 5 a 9 | maior que o anterior (ex.: 2.0x) |
| >= 10 | máximo (ex.: 3.0x) |

A função `multiplierFor` é **monotônica não decrescente**: nunca diminui quando os acertos consecutivos aumentam.

### Catálogo de Conquistas

| BadgeId | Condição |
|---|---|
| `primeira-licao` | Primeira lição concluída |
| `ofensiva-7` | Ofensiva atinge 7 dias |
| `mestre-distribuidos` | Módulo `distribuidos` concluído com 100% |
| `entrevista-100` | Entrevista com nota máxima (100%) |
| `coruja-noturna` | Atividade de estudo após 22h00 local |

### Classificação de tópicos fracos (Modo_Revisao)

Um tópico é **fraco** se `taxaDeAcerto < 60%` **OU** `nota < 6` (escala 0..10). O plano de revisão ordena do menor para o maior desempenho:
- 0 tópicos fracos → sem plano, mensagem de ausência.
- 1 a 2 fracos → plano com todos os fracos.
- ≥ 3 fracos → plano com 3 a 5 tópicos.

## Correctness Properties

*Uma propriedade é uma característica ou comportamento que deve permanecer verdadeiro em todas as execuções válidas de um sistema — essencialmente, uma afirmação formal sobre o que o sistema deve fazer. Propriedades servem de ponte entre especificações legíveis por humanos e garantias de correção verificáveis por máquina.*

Esta seção foca no **núcleo de lógica pura** da plataforma, onde testes baseados em propriedades agregam mais valor (cálculos de XP/nível, ofensiva, validação e round-trip de estado, classificação de tópicos fracos, transições da jornada). Critérios puramente de UI, estética ou de integração com a API externa não recebem propriedades aqui e são cobertos pela Estratégia de Testes (exemplos, snapshots e mocks).

### Property 1: Validação e normalização de Estado_Sessao

*Para todo* objeto bruto, `validateState` deve aceitá-lo se e somente se ele estiver conforme o schema (chaves `user`, `progress`, `history`, `badges`, `reviewList`; tipos e faixas corretos; `badges` ≤ 500; `reviewList` ≤ 1000; cada coleção de `history` ≤ 1000) e, quando aceito, o estado normalizado deve continuar conforme o schema.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 2: Round-trip de exportação/importação

*Para todo* `Estado_Sessao` válido, `deserialize(serialize(estado))` deve produzir um `Estado_Sessao` equivalente ao original, e os identificadores de módulo em `progress.modules` devem permanecer inalterados (estabilidade dos ids).

**Validates: Requirements 12.7, 12.3, 2.6, 4.3**

### Property 3: Rejeição de estado inválido na leitura e importação

*Para toda* string (incluindo JSON malformado, JSON válido fora do schema e ruído arbitrário), `load`/`deserialize` deve tratá-la como ausente/rejeitada — retornando um resultado de falha descritivo — sem lançar exceção e sem corromper o estado em memória.

**Validates: Requirements 2.8, 12.4**

### Property 4: Validade de usuário no boot e no onboarding

*Para todo* objeto de usuário, `isValidUser` deve retornar verdadeiro se e somente se `name` tiver de 1 a 50 caracteres após trim, `cargo` pertencer ao conjunto de cargos definido e `nivel` pertencer a {Iniciante, Intermediário, Avançado}; e a decisão de boot (exibir Painel) deve coincidir exatamente com esse resultado. Quando inválido na conclusão do onboarding, os dados de entrada devem permanecer inalterados.

**Validates: Requirements 1.2, 1.5, 1.9, 1.10**

### Property 5: Mensagem inspiradora contém o nome

*Para todo* nome válido (1 a 50 caracteres após trim), a mensagem inspiradora gerada deve conter o nome informado como substring.

**Validates: Requirements 1.6**

### Property 6: XP base por tipo de evento

*Para todo* `Estado_Sessao` e evento de XP, o XP concedido por `awardXp` deve ser igual à base do evento multiplicada pelo multiplicador de sequência, em que a base é 10 para acerto, 15 para bônus de perfeição e 50 para conclusão de módulo, e o XP resultante deve permanecer um inteiro no intervalo [0, 999.999.999].

**Validates: Requirements 9.1, 9.2, 9.3**

### Property 7: XP de entrevista proporcional à nota

*Para toda* nota geral de 0 a 10, o XP concedido pela conclusão de entrevista deve estar no intervalo [30, 100] e ser monotonicamente não decrescente em relação à nota.

**Validates: Requirements 9.4**

### Property 8: Multiplicador de sequência monotônico

*Para toda* contagem de acertos consecutivos, `multiplierFor` deve ser monotonicamente não decrescente e respeitar os degraus definidos em 3, 5 e 10 acertos (aumentando apenas nesses limiares).

**Validates: Requirements 9.5**

### Property 9: Nível derivado do XP

*Para todo* XP acumulado, `levelForXp` deve ser monotonicamente não decrescente (mais XP nunca reduz o nível), retornar um nível no intervalo [1, 100] e um título pertencente ao conjunto {Estagiário Curioso, Dev Júnior, Engenheiro Sênior, Arquiteto de Sistemas, CTO Lendário}; e, após qualquer `awardXp`, deve valer `estado.progress.level == levelForXp(estado.progress.xp)`.

**Validates: Requirements 9.6, 9.7**

### Property 10: Barra de progresso de nível

*Para todo* XP acumulado, `levelProgressPercent` deve retornar um valor no intervalo [0, 100] que represente a proporção do XP entre o limiar do nível atual e o limiar do próximo nível.

**Validates: Requirements 3.7**

### Property 11: Incremento de ofensiva por dia

*Para todo* `Estado_Sessao` e data de estudo, `registerStudy` deve incrementar `streak` se e somente se a data for posterior, em granularidade de dia, a `lastStudyDate`; estudar no mesmo dia não deve incrementar; e `lastStudyDate` deve ser atualizado para uma data maior ou igual à anterior.

**Validates: Requirements 10.3**

### Property 12: Aviso de ofensiva em risco

*Para todo* `Estado_Sessao` e data corrente, a decisão de exibir o aviso de ofensiva em risco deve ser verdadeira se e somente se houver ofensiva ativa (`streak > 0`) e não tiver havido estudo no dia corrente (`lastStudyDate` anterior a hoje).

**Validates: Requirements 10.5**

### Property 13: Concessão da conquista Coruja Noturna

*Para todo* horário local de atividade de estudo, a conquista "Coruja Noturna" deve ser concedida se e somente se a hora local for igual ou superior a 22h00.

**Validates: Requirements 10.4**

### Property 14: Idempotência da concessão de conquistas

*Para todo* `Estado_Sessao` e conjunto de conquistas, `grantBadges` aplicado uma vez ou repetidamente deve produzir o mesmo conjunto final de `badges`, sem duplicatas, e toda conquista cuja condição seja satisfeita por `evaluateAchievements` deve estar presente após a concessão.

**Validates: Requirements 10.1**

### Property 15: Idempotência da adição à lista de revisão

*Para toda* `Lista_Revisao` e conceito, adicionar o conceito deve incluí-lo caso ausente e manter a lista inalterada caso já presente; adicionar duas vezes deve produzir o mesmo resultado que adicionar uma vez (sem duplicatas).

**Validates: Requirements 7.4, 7.8**

### Property 16: Validação da busca no Modo Livre

*Para toda* string de busca, a chamada ao `Cliente_API` deve ocorrer se e somente se o comprimento após trim estiver entre 1 e 200 caracteres; buscas vazias ou compostas apenas por espaços devem ser rejeitadas sem chamar a API.

**Validates: Requirements 7.2, 7.7**

### Property 17: Histórico de buscas ordenado e limitado

*Para todo* histórico de buscas, a exibição no Modo Livre deve estar ordenada por data em ordem decrescente e conter no máximo 50 itens (os mais recentes).

**Validates: Requirements 7.6**

### Property 18: Registro de histórico preserva campos

*Para toda* entrevista concluída e toda busca concluída, o registro adicionado a `history.interviews` (área, nível, duração, nota, data) ou a `history.searches` (conceito, data) deve estar presente no estado com exatamente os campos fornecidos.

**Validates: Requirements 6.8, 7.5**

### Property 19: Classificação de tópico fraco

*Para todo* tópico com taxa de acerto e nota, a classificação como "fraco" deve ser verdadeira se e somente se a taxa de acerto for inferior a 60% OU a nota for inferior a 6 na escala de 0 a 10.

**Validates: Requirements 8.1**

### Property 20: Plano de revisão dimensionado e ordenado

*Para todo* conjunto de tópicos fracos, o plano de revisão deve: não existir quando o conjunto for vazio; conter todos os tópicos quando houver 1 ou 2; conter de 3 a 5 tópicos quando houver 3 ou mais; e, em qualquer caso não vazio, estar ordenado do menor para o maior desempenho.

**Validates: Requirements 8.2, 8.6, 8.7**

### Property 21: Estado único de cada nó da jornada

*Para todo* estado de progresso, cada nó do mapa da jornada deve ter exatamente um estado entre "bloqueado", "desbloqueado" e "concluído".

**Validates: Requirements 5.1**

### Property 22: Conclusão de lição desbloqueia o próximo nó

*Para toda* sequência de lições, concluir uma lição deve marcá-la como concluída no estado e atribuir o estado "desbloqueado" ao próximo nó da sequência, quando este existir.

**Validates: Requirements 5.8, 5.9**

### Property 23: Lição bloqueada não inicia

*Para todo* nó no estado "bloqueado", a tentativa de iniciar a lição deve ser rejeitada e o nó deve permanecer no estado "bloqueado".

**Validates: Requirements 5.3**

### Property 24: Gating de módulos por nível de conhecimento

*Para todo* `Estado_Sessao`: quando o nível de conhecimento é "Iniciante" ou "Intermediário", um módulo que possua um módulo anterior na sequência deve estar acessível se e somente se o módulo anterior tiver `completed == true`; quando o nível é "Avançado", qualquer módulo deve estar acessível independentemente da conclusão dos anteriores.

**Validates: Requirements 5.10, 5.11**

### Property 25: Feedback de múltipla escolha correto

*Para toda* pergunta de múltipla escolha com alternativa correta definida e qualquer escolha, o feedback deve indicar acerto se e somente se a escolha for igual à alternativa correta, e deve sempre informar qual é a alternativa correta.

**Validates: Requirements 6.6**

### Property 26: Validação de shape das avaliações e relatórios

*Para toda* avaliação de resposta aberta e todo relatório final, a validação deve aceitar apenas estruturas conformes: avaliação com nota inteira de 0 a 10, ao menos um ponto correto e ao menos um ponto a melhorar; relatório com ao menos um ponto forte, ao menos um ponto fraco, nota geral de 0 a 10 e ao menos uma recomendação.

**Validates: Requirements 6.5, 6.7**

### Property 27: Quantidade de perguntas e bloqueio da entrevista

*Para toda* configuração de entrevista, o início deve ser impedido se e somente se faltar área, nível ou duração; e, quando iniciada, a quantidade de perguntas apresentadas deve ser igual à duração selecionada (5, 10 ou 20).

**Validates: Requirements 6.2, 6.3**

### Property 28: Corpo da requisição à API

*Para todo* modo e prompt, `buildRequestBody` deve produzir um corpo com `model` igual a `claude-sonnet-4-20250514`, `max_tokens` igual a 1000 e `tools` contendo `{ type: "web_search_20250305", name: "web_search" }`.

**Validates: Requirements 13.1**

### Property 29: Parser de blocos de conteúdo robusto

*Para todo* array `content[]` composto por blocos de tipos variados (`text`, `server_tool_use`, `web_search_tool_result` e outros), `parseContentBlocks` deve extrair o texto útil sem lançar exceção, ignorando com segurança os blocos não textuais.

**Validates: Requirements 13.2**

### Property 30: Prompts especializados distintos por modo

*Para todo* par de modos distintos (Jornada, Entrevista, Livre, Revisão), os prompts especializados gerados devem ser não vazios e mutuamente distintos.

**Validates: Requirements 13.5**

### Property 31: Chave de API nunca é serializada

*Para todo* `Estado_Sessao` e toda chave de API armazenada na sessão, a string produzida por `serialize` (e o arquivo de exportação) jamais deve conter a chave de API.

**Validates: Requirements 14.3, 14.4**

### Property 32: Feedback da jornada é encorajador

*Para toda* mensagem de feedback do Modo_Jornada proveniente do catálogo determinístico da plataforma, a mensagem não deve conter termos de uma lista de expressões depreciativas e deve conter ao menos uma frase de incentivo à continuidade.

**Validates: Requirements 5.12**

## Error Handling

A plataforma trata erros de forma graciosa, sem nunca derrubar a aplicação. Categorias e estratégias:

### Persistência (sessionStorage)

- **Quota excedida / armazenamento indisponível** (Req 2.7): `save` captura a exceção, mantém o `Estado_Sessao` em memória intacto e retorna um `SaveResult` de falha. A UI exibe uma mensagem não bloqueante informando que o progresso não pôde ser persistido nesta ação.
- **JSON inválido na leitura** (Req 2.8): `load` captura erros de `JSON.parse` e de validação de schema, tratando a sessão como ausente e direcionando ao Onboarding — sem lançar.

### Importação de arquivo

- **JSON inválido ou fora do schema** (Req 12.4): `deserialize` retorna `{ ok: false, reason }` com mensagem descritiva (ex.: chave ausente, tipo inválido, limite excedido). A importação é rejeitada e o estado atual é preservado.
- **Confirmação**: importação e reset exigem confirmação (dupla, no reset) antes de qualquer efeito destrutivo (Req 12.2, 12.5).

### Chamadas à API da Anthropic

- **Falha de rede / erro HTTP / timeout** (Req 13.4): o `Cliente_API` captura a falha, registra um `ErrorRecord` em `history.errors`, exibe mensagem amigável (sem jargão técnico) e oferece botão de nova tentativa.
- **Chave ausente** (Req 14.1): antes de chamar, verifica `hasKey()`; se ausente, aciona o `Gerenciador_Chave` para coletar a chave com o aviso de segurança (Req 14.2).
- **Resposta com blocos inesperados** (Req 13.2): `parseContentBlocks` é defensivo; blocos desconhecidos são ignorados e, se nenhum texto útil for extraído, exibe mensagem de "conteúdo indisponível, tente novamente".
- **CORS**: todas as requisições incluem o cabeçalho `anthropic-dangerous-direct-browser-access: true` exigido para chamadas a partir do navegador.

### Validação de entrada do usuário

- **Onboarding** (Req 1.5): campos inválidos bloqueiam a conclusão, preservam o que foi preenchido e listam as pendências.
- **Busca vazia** (Req 7.7): bloqueada antes de qualquer chamada à API.
- **Seleções de entrevista incompletas** (Req 6.2): início bloqueado com mensagem das pendências.

### Limites de coleções

- `badges` (≤ 500), `reviewList` (≤ 1000) e cada coleção de `history` (≤ 1000) são truncadas/limitadas na escrita; as mais recentes prevalecem onde a ordem importa (ex.: histórico).

## Testing Strategy

A plataforma adota uma **abordagem dupla**: testes baseados em propriedades (PBT) para o núcleo de lógica pura e testes de exemplo/integração para UI, efeitos e integração com a API externa.

### Ferramentas

- **Runner de testes**: Vitest (rápido, sem configuração pesada, roda em Node com jsdom para o pouco de DOM necessário).
- **Biblioteca de PBT**: **fast-check** (padrão de mercado para PBT em JavaScript/TypeScript). Não implementar PBT do zero.
- **DOM**: jsdom para os poucos testes de exemplo que tocam elementos da interface.
- **Mocks**: `fetch` e `sessionStorage` são mockados nos testes de efeito/integração.

> Comandos de teste devem ser executados em modo de execução única (ex.: `vitest run`), não em modo watch.

### Testes baseados em propriedades (PBT)

- Cada uma das 32 propriedades da seção **Correctness Properties** é implementada por **um único teste de propriedade**.
- Mínimo de **100 iterações** por teste de propriedade (`fast-check` com `{ numRuns: 100 }` ou superior).
- Cada teste é anotado com um comentário referenciando a propriedade do design, no formato:
  **Feature: gamified-tech-learning-platform, Property {número}: {texto da propriedade}**
- Geradores customizados (arbitraries) a construir:
  - `arbEstadoSessao`: gera estados válidos completos (user, progress, modules, history, badges, reviewList) respeitando faixas e limites — base para P1, P2, P31.
  - `arbUser` (válidos e inválidos), incluindo nomes com espaços, vazios, 1, 50 e 51+ caracteres e unicode — P3, P4, P5.
  - `arbXpEvent` e contagens de acertos consecutivos — P6, P7, P8.
  - `arbXp` cobrindo 0, limiares de nível e o teto 999.999.999 — P9, P10.
  - `arbDataEstudo`/`arbHorario` cobrindo mesmo dia, dia seguinte, fuso e a fronteira das 22h — P11, P12, P13.
  - `arbTopicos` com taxas e notas variadas, incluindo fronteiras 60% e nota 6 — P19, P20.
  - `arbJornada` com sequências de lições e estados de nós — P21, P22, P23, P24.
  - `arbContentBlocks` com blocos `text`, `server_tool_use`, `web_search_tool_result` e tipos desconhecidos — P29.

### Testes de exemplo (unitários)

Focados em casos concretos, integração entre componentes e renderização de UI:

- Catálogo fixo de 10 módulos e seus subtópicos na ordem (Req 4.1, 4.2).
- Catálogo de 5 conquistas (Req 10.2).
- Navegação, item ativo, tela inicial Jornada e responsividade no breakpoint de 768px (Req 3.2–3.6, 3.8, 16.1–16.3).
- Alvo de toque ≥ 44×44px (Req 16.3) via inspeção de estilo.
- Nome de arquivo de exportação `progresso-[nome]-[data].json` (Req 12.1) por função pura de nomeação.
- Fluxos de confirmação de importação/reset (Req 12.2, 12.5, 12.6).
- Microinterações e estética (Req 15.x) por verificação de presença de classes/elementos (não computável por PBT).

### Testes de integração (com mocks)

- `Cliente_API` com `fetch` mockado: sucesso (blocos variados), erro HTTP, timeout e retry (Req 13.3, 13.4, 6.4).
- Destino da requisição == `https://api.anthropic.com/v1/messages` quando a chave é usada (Req 14.6).
- `save`/`load` com `sessionStorage` mockado, incluindo cenário de quota excedida (Req 2.5, 2.7).
- Microlição do Modo_Revisao e comparação antes/depois com API mockada (Req 8.3, 8.5).

### Justificativa da separação PBT vs. não-PBT

- **PBT aplica-se** ao núcleo: matemática de XP/nível, ofensiva, multiplicadores, validação e round-trip de estado, classificação de tópicos fracos, transições da jornada, parser de resposta e invariantes de segurança da chave. São funções puras com grande espaço de entrada e propriedades universais claras.
- **PBT não se aplica** a: estética e microinterações (Req 15), layout responsivo (Req 16), catálogos fixos (Req 4.1, 4.2, 10.2), e comportamento da API externa/CORS — cobertos por exemplos, snapshots de configuração e mocks, pois seu comportamento não varia significativamente com entradas geradas e/ou depende de serviços externos.
