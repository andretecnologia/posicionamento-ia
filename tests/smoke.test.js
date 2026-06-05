import { describe, it, expect } from "vitest";
import fc from "fast-check";

// Smoke test da infraestrutura de testes (tarefa 1.1).
// Verifica que Vitest, o ambiente jsdom e o fast-check estão operacionais.
describe("infraestrutura de testes", () => {
  it("executa um teste de exemplo com Vitest", () => {
    expect(1 + 1).toBe(2);
  });

  it("disponibiliza o ambiente jsdom (document/window)", () => {
    expect(typeof document).toBe("object");
    expect(typeof window).toBe("object");
    const el = document.createElement("div");
    el.id = "app";
    expect(el.id).toBe("app");
  });

  it("executa uma propriedade simples com fast-check", () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        return a + b === b + a;
      }),
    );
  });
});
