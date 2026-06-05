import { defineConfig } from "vitest/config";

// Configuração do Vitest para o núcleo de lógica pura e a UI (jsdom).
// Execução única por padrão via `vitest run` (sem modo watch) — Notes do plano.
export default defineConfig({
  test: {
    // Ambiente jsdom para permitir testes que tocam o DOM (telas de UI).
    environment: "jsdom",
    // Habilita APIs globais (describe/it/expect) sem import explícito.
    globals: true,
    // Não reexecutar em modo watch automaticamente; `vitest run` já é single-run.
    watch: false,
    include: ["tests/**/*.test.js", "src/**/*.test.js"],
  },
});
