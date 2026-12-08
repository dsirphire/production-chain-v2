// Section module: modules/admin/reset
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.adminControl = async function adminControl() {
      const box = document.getElementById("ab");
      box.innerHTML = `<h2>Active batches</h2><div id="activeBatchList">Loading…</div>
        <h2>Complete Reset</h2><div class="card"><p>Permanently delete active orders, batches, scans, remarks, flags and priorities. Removal archive, duplicate blocks, users and stages are retained. All devices will be signed out. Stop scanning and download a backup first.</p>
        <button id="backupChain">Download backup JSON</button> <button id="resetAll" class="danger">Complete Reset</button></div>`;
      document.getElementById("backupChain").onclick = async () => { try { ctx.downloadChain("production-backup.json",JSON.stringify(await ctx.rpc("chain_backup",{p_token:ctx.T()}),null,2),"application/json"); } catch(e){ctx.toast(e.message);} };
      document.getElementById("resetAll").onclick = async function () {
        if (!confirm("Backup downloaded and team scanning stopped? This permanently deletes operational data.")) return;
        const word = prompt("Type RESET ALL to confirm");
        if (word !== "RESET ALL") return;
        this.disabled = true;
        try { await ctx.rpc("complete_tracker_reset", {p_token:ctx.T(),p_confirm:word}); ctx.store.del("lastSearch"); ctx.doLogout(true); ctx.toast("Reset complete. Please sign in again."); }
        catch(e) { ctx.toast(e.message); this.disabled=false; }
      };
      try {
        const rows = await ctx.rpc("active_batches_admin", {p_token:ctx.T()});
        const list = box.querySelector("#activeBatchList");
        list.innerHTML = rows.map(b => `<div class="card row between"><div><b>${ctx.esc(b.code)}</b><div class="muted">${b.total} orders · ${b.pending} unfinished · ${ctx.esc(ctx.fmtTime(b.created_at))}</div></div><button data-finish="${ctx.esc(b.code)}">Finish Batch</button></div>`).join("") || `<p class="muted">No active batches.</p>`;
        list.querySelectorAll("[data-finish]").forEach(btn => btn.onclick = async () => {
          const b = rows.find(x => x.code === btn.dataset.finish);
          if (!confirm(b.code + " — finish batch? " + b.pending + " unfinished orders. Finished batches cannot be scanned.")) return;
          btn.disabled=true;
          try { await ctx.rpc("finish_batch", {p_token:ctx.T(),p_code:b.code}); if(ctx.batchSession===b.code) ctx.closeBatch(); ctx.toast("Batch finished"); ctx.adminControl(); }
          catch(e) { ctx.toast(e.message); btn.disabled=false; }
        });
      } catch(e) { box.querySelector("#activeBatchList").textContent=e.message; }
    };
}
