// Section module: core/dom
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.CFG = window.APP_CONFIG || {};

  ctx.$app = document.getElementById("app");

  ctx.$nav = document.getElementById("nav");

  ctx.$toast = document.getElementById("toast");

  ctx.$modal = document.getElementById("modal");

  ctx.$print = document.getElementById("print-area");
}
