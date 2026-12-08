// Section module: core/router
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.refreshTimer = undefined;

  ctx.render = async function render() {
      clearInterval(ctx.refreshTimer); ctx.closeModal();
      let view = (location.hash || "#scan").slice(1);
      if (!ctx.session) {
        ctx.stopCam(); ctx.renderNav(null);
        let needs = false;
        try { needs = await ctx.rpc("needs_setup"); } catch (e) { return ctx.showError(e); }
        return needs ? ctx.viewSetup() : ctx.viewLogin();
      }
      const allowed = ctx.tabsFor(ctx.session.user).map((t) => t[0]);
      if (!allowed.includes(view)) view = "scan";
      if (view !== "scan") ctx.stopCam();
      ctx.renderNav(view);
      if (view === "scan") return ctx.viewScan();
      if (view === "dash") return ctx.viewDash();
      if (view === "search") return ctx.viewSearch();
      if (view === "admin") return ctx.viewAdmin();
      if (view === "overview") return ctx.viewOverview();
      if (view === "analytics") return ctx.viewAnalytics();
      if (view === "chain") return ctx.viewChain();
      if (view === "employees") return ctx.viewEmployees();
    };

  ctx.showError = function showError(e) {
      ctx.$app.innerHTML = `<div class="card" style="margin-top:20px"><b>Error</b><p class="muted">${ctx.esc(e.message)}</p>
        <button onclick="location.reload()">Retry</button></div>`;
    };
}
