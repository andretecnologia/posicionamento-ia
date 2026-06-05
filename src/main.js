// Ponto de entrada da aplicação (ES module).
// O bootstrap e o roteamento completos serão implementados na tarefa 15.1.
// Este placeholder garante que o <script type="module" src="src/main.js"> do
// index.html resolva sem erro durante o desenvolvimento.

// Inicializa os ícones do Lucide quando disponíveis (carregados via CDN).
if (typeof window !== "undefined" && window.lucide) {
  window.lucide.createIcons();
}
