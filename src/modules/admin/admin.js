// Section module: modules/admin/admin
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.adminTab = "stages";

  ctx.viewAdmin = async function viewAdmin() {
      let d;
      try { d = await ctx.rpc("admin_data", { p_token: ctx.T() }); } catch (e) { return ctx.showError(e); }
      ctx.$app.innerHTML = `
        <div class="muted" style="font-weight:600;color:#5B21B6">MASTER ADMIN</div>
        <h1>${ctx.adminTab === "stages" ? "Stages" : ctx.adminTab === "users" ? "Users" : ctx.adminTab === "control" ? "Batch & Reset" : ctx.adminTab === "manage" ? "Batch Management" : "Orders import"}</h1>
        <div class="seg" style="grid-template-columns:repeat(5,minmax(0,1fr));margin-top:12px">
          <button data-t="stages" class="${ctx.adminTab === "stages" ? "on" : ""}">Stages</button>
          <button data-t="users" class="${ctx.adminTab === "users" ? "on" : ""}">Users</button>
          <button data-t="import" class="${ctx.adminTab === "import" ? "on" : ""}">Import</button>
          <button data-t="manage" class="${ctx.adminTab === "manage" ? "on" : ""}">Batches</button><button data-t="control" class="${ctx.adminTab === "control" ? "on" : ""}">Reset</button>
        </div><div id="ab"></div>`;
      ctx.$app.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => { ctx.adminTab = b.dataset.t; ctx.viewAdmin(); });
      if (ctx.adminTab === "stages") ctx.adminStages(d);
      else if (ctx.adminTab === "users") ctx.adminUsers(d);
      else if (ctx.adminTab === "control") ctx.adminControl();
      else if (ctx.adminTab === "manage") ctx.adminManageBatches();
      else ctx.adminImport();
    };
}
