// src/catalog.js
//
// Catálogos e constantes de domínio da Plataforma Gamificada de Aprendizado
// Técnico (núcleo puro, sem efeitos colaterais). Este módulo concentra dados
// estáveis e funções puras de mapeamento usados pelo restante do núcleo:
//
//  - MODULES: os 10 Modulos com `id` estável e subtópicos na ordem definida
//    (Requisitos 4.1, 4.2, 4.3).
//  - LEVEL_TITLES + threshold(level)/levelTitleForLevel: tabela de limiares de
//    XP monotônica estritamente crescente com títulos temáticos
//    (Requisitos 9.6, 9.7, 3.7).
//  - STREAK_MULTIPLIERS + multiplierFor: degraus de multiplicador de sequência
//    nos limiares 3, 5 e 10 acertos (Requisito 9.5).
//  - ACHIEVEMENTS: catálogo das 5 conquistas (Requisito 10.2).
//  - WEAK_TOPIC_THRESHOLDS + isWeakTopic: limiares de tópico fraco
//    (taxa < 60% OU nota < 6) (Requisito 8.1).
//
// Todas as exportações deste módulo são imutáveis (Object.freeze) para garantir
// que os catálogos permaneçam constantes entre recarregamentos, sessões e
// operações de exportação/importação.

/**
 * Catálogo fixo dos 10 Modulos.
 *
 * Cada módulo possui:
 *  - `id`: identificador estável (slug) usado como chave em
 *    `progress.modules` do Estado_Sessao. Permanece constante entre
 *    recarregamentos, sessões e import/export (Requisito 4.3).
 *  - `name`: nome de exibição (Requisito 4.1).
 *  - `subtopics`: subtópicos na ordem definida (Requisito 4.2).
 *
 * A ordem do array define a sequência de desbloqueio dos módulos.
 *
 * @type {ReadonlyArray<{ id: string, name: string, subtopics: ReadonlyArray<string> }>}
 */
export const MODULES = Object.freeze([
  Object.freeze({
    id: "fundamentos",
    name: "Fundamentos de Engenharia",
    subtopics: Object.freeze([
      "OOP",
      "Programação Funcional",
      "Clean Code",
      "SOLID",
      "Design Patterns",
      "Estruturas de Dados",
      "Algoritmos",
      "Complexidade",
    ]),
  }),
  Object.freeze({
    id: "sre",
    name: "SRE & Confiabilidade",
    subtopics: Object.freeze([
      "SLOs/SLIs",
      "Error Budget",
      "Observabilidade",
      "Chaos Engineering",
      "Disaster Recovery",
    ]),
  }),
  Object.freeze({
    id: "cloud-devops",
    name: "Cloud & DevOps",
    subtopics: Object.freeze([
      "IaC",
      "CI/CD",
      "Segurança",
      "Kubernetes",
      "Containers",
    ]),
  }),
  Object.freeze({
    id: "distribuidos",
    name: "Sistemas Distribuídos",
    subtopics: Object.freeze([
      "CAP/PACELC",
      "Consenso",
      "Consistência",
      "Saga",
      "CQRS",
      "Event Sourcing",
    ]),
  }),
  Object.freeze({
    id: "ddd",
    name: "DDD",
    subtopics: Object.freeze([
      "Bounded Contexts",
      "Aggregates",
      "Domain Events",
      "Repositórios",
      "Context Mapping",
    ]),
  }),
  Object.freeze({
    id: "mensageria",
    name: "Integração & Mensageria",
    subtopics: Object.freeze([
      "Kafka",
      "RabbitMQ",
      "REST vs GraphQL vs gRPC",
      "Circuit Breaker",
    ]),
  }),
  Object.freeze({
    id: "bancos-dados",
    name: "Bancos de Dados",
    subtopics: Object.freeze([
      "SQL vs NoSQL",
      "Sharding",
      "Caching",
      "Migrations",
      "ACID vs BASE",
    ]),
  }),
  Object.freeze({
    id: "testes",
    name: "Testes & Qualidade",
    subtopics: Object.freeze([
      "Pirâmide de testes",
      "TDD",
      "Contract Testing",
      "Segurança de APIs",
      "Autenticação/Autorização",
    ]),
  }),
  Object.freeze({
    id: "ia-aplicada",
    name: "IA Aplicada",
    subtopics: Object.freeze([
      "RAG",
      "Embeddings",
      "Fine-tuning",
      "Prompt Engineering",
      "Vector DBs",
    ]),
  }),
  Object.freeze({
    id: "comportamental",
    name: "Comportamental & Liderança",
    subtopics: Object.freeze([
      "STAR method",
      "cenários clássicos",
      "liderança técnica",
    ]),
  }),
]);

/**
 * Lista ordenada dos ids estáveis dos módulos, na sequência de desbloqueio.
 * @type {ReadonlyArray<string>}
 */
export const MODULE_IDS = Object.freeze(MODULES.map((m) => m.id));

/**
 * Retorna o Modulo pelo seu id estável, ou `undefined` se não existir.
 * @param {string} id
 * @returns {{ id: string, name: string, subtopics: ReadonlyArray<string> } | undefined}
 */
export function getModuleById(id) {
  return MODULES.find((m) => m.id === id);
}

// ---------------------------------------------------------------------------
// Níveis (limiares de XP) e títulos temáticos
// ---------------------------------------------------------------------------

/** Nível mínimo. */
export const MIN_LEVEL = 1;
/** Nível máximo (clamp em 100). */
export const MAX_LEVEL = 100;

/**
 * Coeficiente da progressão quadrática de limiares de XP.
 * `threshold(level) = STEP * (level - 1)^2`, garantindo `threshold(1) = 0`
 * e crescimento estritamente monotônico para `level` em [1, 100].
 * @type {number}
 */
export const XP_THRESHOLD_STEP = 100;

/**
 * Limiar de XP necessário para atingir um determinado `level`.
 *
 * Propriedades garantidas:
 *  - `threshold(1) === 0` (Requisito 9.6).
 *  - Estritamente crescente em `level` (mais nível exige mais XP), o que
 *    assegura que `levelForXp` seja monotônica não decrescente.
 *
 * @param {number} level Nível inteiro em [1, 100].
 * @returns {number} XP acumulado mínimo para o nível (inteiro, >= 0).
 */
export function threshold(level) {
  const lvl = Math.trunc(level);
  if (lvl <= MIN_LEVEL) return 0;
  const capped = lvl > MAX_LEVEL ? MAX_LEVEL : lvl;
  return XP_THRESHOLD_STEP * (capped - 1) * (capped - 1);
}

/**
 * Títulos temáticos atribuídos ao Nivel, em faixas crescentes de XP/nível.
 * A progressão segue a ordem definida no Requisito 9.6. Cada faixa cobre um
 * intervalo de níveis [minLevel, maxLevel] (inclusivos), cobrindo 1..100 sem
 * lacunas nem sobreposições.
 *
 * @type {ReadonlyArray<{ title: string, minLevel: number, maxLevel: number }>}
 */
export const LEVEL_TITLES = Object.freeze([
  Object.freeze({ title: "Estagiário Curioso", minLevel: 1, maxLevel: 20 }),
  Object.freeze({ title: "Dev Júnior", minLevel: 21, maxLevel: 40 }),
  Object.freeze({ title: "Engenheiro Sênior", minLevel: 41, maxLevel: 60 }),
  Object.freeze({ title: "Arquiteto de Sistemas", minLevel: 61, maxLevel: 80 }),
  Object.freeze({ title: "CTO Lendário", minLevel: 81, maxLevel: 100 }),
]);

/**
 * Conjunto (ordenado) apenas dos títulos temáticos de nível.
 * @type {ReadonlyArray<string>}
 */
export const LEVEL_TITLE_NAMES = Object.freeze(LEVEL_TITLES.map((t) => t.title));

/**
 * Retorna o título temático correspondente a um nível em [1, 100].
 * Níveis fora do intervalo são limitados (clamp) às faixas extremas.
 * @param {number} level
 * @returns {string}
 */
export function levelTitleForLevel(level) {
  const lvl = Math.trunc(level);
  const found = LEVEL_TITLES.find(
    (t) => lvl >= t.minLevel && lvl <= t.maxLevel,
  );
  if (found) return found.title;
  // Clamp: abaixo do mínimo => primeiro título; acima do máximo => último.
  return lvl < MIN_LEVEL
    ? LEVEL_TITLES[0].title
    : LEVEL_TITLES[LEVEL_TITLES.length - 1].title;
}

// ---------------------------------------------------------------------------
// Multiplicadores de sequência (limiares em 3, 5 e 10 acertos)
// ---------------------------------------------------------------------------

/**
 * Degraus do multiplicador de XP por acertos consecutivos.
 * Ordenados por `minStreak` crescente. `multiplierFor` é monotônica não
 * decrescente, aumentando apenas nos limiares 3, 5 e 10 (Requisito 9.5).
 *
 * @type {ReadonlyArray<{ minStreak: number, multiplier: number }>}
 */
export const STREAK_MULTIPLIERS = Object.freeze([
  Object.freeze({ minStreak: 0, multiplier: 1.0 }),
  Object.freeze({ minStreak: 3, multiplier: 1.5 }),
  Object.freeze({ minStreak: 5, multiplier: 2.0 }),
  Object.freeze({ minStreak: 10, multiplier: 3.0 }),
]);

/**
 * Retorna o multiplicador de XP para uma quantidade de acertos consecutivos.
 *
 * Comportamento (Requisito 9.5):
 *  - < 3 acertos  => 1.0x
 *  - 3 a 4        => 1.5x
 *  - 5 a 9        => 2.0x
 *  - >= 10        => 3.0x
 *
 * Função monotônica não decrescente: nunca diminui quando os acertos
 * consecutivos aumentam.
 *
 * @param {number} consecutiveCorrect Acertos consecutivos (inteiro >= 0).
 * @returns {number} Multiplicador (>= 1.0).
 */
export function multiplierFor(consecutiveCorrect) {
  const n = Math.trunc(consecutiveCorrect);
  let result = STREAK_MULTIPLIERS[0].multiplier;
  for (const step of STREAK_MULTIPLIERS) {
    if (n >= step.minStreak) {
      result = step.multiplier;
    } else {
      break;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Catálogo de Conquistas (5 badges)
// ---------------------------------------------------------------------------

/**
 * Catálogo fixo das 5 Conquistas (Requisito 10.2).
 * Cada conquista possui um `id` estável (BadgeId), um `name` de exibição e uma
 * `description` da condição de concessão.
 *
 * @type {ReadonlyArray<{ id: string, name: string, description: string }>}
 */
export const ACHIEVEMENTS = Object.freeze([
  Object.freeze({
    id: "primeira-licao",
    name: "Primeira lição concluída",
    description: "Conclua sua primeira lição.",
  }),
  Object.freeze({
    id: "ofensiva-7",
    name: "Ofensiva de 7 dias",
    description: "Mantenha uma ofensiva de 7 dias consecutivos de estudo.",
  }),
  Object.freeze({
    id: "mestre-distribuidos",
    name: "Mestre em Sistemas Distribuídos",
    description: "Conclua o módulo de Sistemas Distribuídos com 100%.",
  }),
  Object.freeze({
    id: "entrevista-100",
    name: "100% no modo Entrevista",
    description: "Obtenha nota máxima (100%) em uma entrevista simulada.",
  }),
  Object.freeze({
    id: "coruja-noturna",
    name: "Coruja Noturna",
    description: "Realize uma atividade de estudo após as 22h00 do horário local.",
  }),
]);

/**
 * Lista dos ids estáveis das conquistas (BadgeId).
 * @type {ReadonlyArray<string>}
 */
export const ACHIEVEMENT_IDS = Object.freeze(ACHIEVEMENTS.map((a) => a.id));

/**
 * Retorna a Conquista pelo seu id estável, ou `undefined` se não existir.
 * @param {string} id
 * @returns {{ id: string, name: string, description: string } | undefined}
 */
export function getAchievementById(id) {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

// ---------------------------------------------------------------------------
// Classificação de tópicos fracos (Modo_Revisao)
// ---------------------------------------------------------------------------

/**
 * Limiares para classificação de um tópico como "fraco".
 *  - `MIN_RATE_PERCENT`: taxa de acerto mínima aceitável, em porcentagem (60%).
 *  - `MIN_SCORE`: nota mínima aceitável na escala 0..10 (6).
 *
 * Um tópico é fraco se `taxaDeAcerto < 60%` OU `nota < 6` (Requisito 8.1).
 *
 * @type {{ MIN_RATE_PERCENT: number, MIN_SCORE: number }}
 */
export const WEAK_TOPIC_THRESHOLDS = Object.freeze({
  MIN_RATE_PERCENT: 60,
  MIN_SCORE: 6,
});

/**
 * Classifica um tópico como fraco com base na taxa de acerto e/ou na nota.
 *
 * Regra (Requisito 8.1): fraco se `ratePercent < 60` OU `score < 6`.
 * Argumentos `null`/`undefined` são ignorados na respectiva comparação,
 * permitindo classificar com apenas um dos critérios disponível.
 *
 * @param {{ ratePercent?: number|null, score?: number|null }} topic
 * @returns {boolean} `true` se o tópico for fraco.
 */
export function isWeakTopic({ ratePercent, score } = {}) {
  const rateIsWeak =
    typeof ratePercent === "number" &&
    ratePercent < WEAK_TOPIC_THRESHOLDS.MIN_RATE_PERCENT;
  const scoreIsWeak =
    typeof score === "number" && score < WEAK_TOPIC_THRESHOLDS.MIN_SCORE;
  return rateIsWeak || scoreIsWeak;
}
