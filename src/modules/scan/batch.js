// Counts derive from existing read-only RPCs; no database changes.
export function scanCounts(d, progress, user) {
  const pending = (d.pending || []).length;
  const done = (d.received || []).length + Number(d.ahead || 0);
  const behindN = (d.behind || []).reduce((sum,x)=>sum+Number(x.n || 0),0);
  const total = Number(d.total || 0);
  const personal = Array.isArray(progress?.orders) && String(progress.code) === String(d.code) && user?.id != null && user?.stage_id != null
    ? progress.orders.filter(o => (o.history || []).some(e => String(e.stage_id) === String(user.stage_id) && String(e.user_id) === String(user.id) && !e.undone && !e.override) && Number((progress.stages || []).find(s=>String(s.id)===String(user.stage_id))?.position)>1).length : null;
  return {total,done,available:done+pending,personal,behindN};
}
// Section module: modules/scan/batch
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.refreshBatch = async function refreshBatch() {
      if (!ctx.batchSession || ctx.mode !== "single") return;
      const code = ctx.batchSession, seq = ++refreshSequence;
      try {
        const [data, progress] = await Promise.all([
          ctx.rpc("batch_open", { p_token: ctx.T(), p_code: code }),
          ctx.rpc("chain_batch_progress", { p_token: ctx.T(), p_code: code }).catch(() => null)
        ]);
        if (seq !== refreshSequence || ctx.batchSession !== code) return;
        ctx.batchData = data; ctx.scanProgress = progress;
      } catch (e) {
        if (seq !== refreshSequence || ctx.batchSession !== code) return;
        ctx.toast(e.message); return;
      }
      ctx.renderBatchSession();
    };

  ctx.closeBatch = function closeBatch() {
      ctx.batchSession = null; ctx.batchData = null; ctx.scanProgress = null; ctx.store.del("batchSession");
      ctx.lastResult = null; ctx.renderLastResult(); ctx.renderBatchSession(); ctx.setHint();
    };

  ctx.SHOW_ROWS = 50;

  ctx.pendOpen = false;
  ctx.scanProgress = null;
  let refreshSequence = 0;
  ctx.pendQ = "";

  ctx.isAdmin = () => ctx.session && ctx.session.user.role === "admin";

  ctx.isBoss = () => ctx.session && ["admin", "supervisor"].includes(ctx.session.user.role);

  ctx.filterList = function filterList(list, q) {
      q = String(q || "").trim().toUpperCase();
      if (!q) return list;
      return list.filter((x) => String(x.order_no || "").toUpperCase().includes(q) || String(x.awb || "").toUpperCase().includes(q) || String(x.details || "").toUpperCase().includes(q));
    };

  ctx.prioBadge = (x) => (x.priority ? ` <span class="prio-badge">PRIORITY</span>` : "");

  ctx.pendRowsHtml = function pendRowsHtml(pend) {
      const f = ctx.filterList(pend, ctx.pendQ), shown = f;
      return (shown.map((x) => `<div class="${x.priority ? "prio-row" : ""}">
          <div class="grow"><div>${ctx.esc(x.order_no)} <span class="ns-badge">NOT SCANNED</span>${ctx.prioBadge(x)}</div>
            <div class="muted">${x.awb && x.awb !== x.order_no ? "AWB …" + ctx.esc(String(x.awb).slice(-4)) + " · " : ""}${ctx.esc(x.details || "")} · ${ctx.esc(x.person || "")}</div></div>
          <span class="muted">Scan barcode</span></div>`).join("")
        || `<div class="muted" style="background:#fff">"${ctx.esc(ctx.pendQ)}" — no matching label</div>`)
        + (f.length > ctx.SHOW_ROWS ? `<div class="muted" style="background:#fff">+ ${f.length - ctx.SHOW_ROWS} more labels. Search by last digits.</div>` : "");
    };

  ctx.bindAddButtons = function bindAddButtons(root) {
      root.querySelectorAll("[data-add]").forEach((b) => b.onclick = () => ctx.handleCode(b.dataset.add, true));
    };

  ctx.renderBatchSession = function renderBatchSession() {
      const box = document.getElementById("batchBox"); if (!box || ctx.mode !== "single") return;
      const d = ctx.batchData;
      if (!ctx.batchSession || !d || String(d.code) !== String(ctx.batchSession)) { box.innerHTML = ""; return; }
      const pend = d.pending || [], recv = d.received || [], behind = d.behind || [];
      const counts = scanCounts(d, ctx.scanProgress, ctx.session.user);
      const {total, done, available, personal, behindN} = counts;
      const expanded = Array.from(box.querySelectorAll(".scan-extra"), el=>el.open);
      const searchFocused = document.activeElement?.id === "pendQ";
      const cursor = searchFocused ? document.activeElement.selectionStart : null;
      box.innerHTML = `
        <section class="scan-work card">
          <div class="row between scan-work-head"><div><div class="muted">Active batch · ${ctx.esc(d.my_stage || ctx.session.user.stage_name || "")}</div><h2>${ctx.esc(d.code)}</h2></div><button id="bsClose">Close batch</button></div>
          <div class="scan-counts">
            <div><span>Actual orders</span><strong>${total}</strong><small>Entire batch</small></div>
            <div><span>Received orders</span><strong>${available}</strong><small>Available to your stage</small></div>
            <div><span>You scanned</span><strong>${personal === null ? "—" : personal}</strong><small>${personal === null ? "History unavailable" : "Your recorded scans"}</small></div>
          </div>
          <div class="scan-track" role="img" aria-label="${done} stage completed out of ${total}"><i style="width:${total ? Math.min(100,100*done/total) : 0}%"></i></div>
          <div class="scan-track-label"><span>${done} stage completed (all staff / overrides)</span><span>${behindN} upstream</span></div>
          <details class="nsbox" id="nsbox" ${ctx.pendOpen ? "open" : ""}>
            <summary><span class="ns-dot"></span><strong>${pend.length} Not Scanned</strong><span class="muted">View order IDs ›</span></summary>
            <p class="muted">Ready at your stage. Find the label and scan it individually.</p>
            <label for="pendQ" class="muted">Find order</label><input id="pendQ" inputmode="search" placeholder="Order ID, AWB or model" value="${ctx.esc(ctx.pendQ)}" autocomplete="off">
            <div class="list notscanned" id="pendList">${pend.length ? ctx.pendRowsHtml(pend) : '<div>No ready labels left to scan.</div>'}</div>
          </details>
          ${behindN ? `<details class="scan-extra"><summary>${behindN} waiting at previous stages</summary>${behind.map(x=>`<div><b>${ctx.esc(x.stage || "Previous stage")}</b> · ${ctx.esc(x.person || "Unassigned")} · ${x.n}<p class="muted">${(x.orders || []).map(ctx.esc).join(", ")}</p></div>`).join("")}</details>` : ""}
          <details class="scan-extra"><summary>Batch details & remarks</summary>
          <p class="muted">Received means scan-based availability, not confirmed physical handover. Stage completion includes all staff and overrides.</p>
          <p class="muted">Created by ${ctx.esc(d.created_by || "")} · ${ctx.esc(ctx.fmtTime(d.created_at))}</p>
          ${recv.length ? `<div class="list">${recv.map(x=>`<div><span class="grow">${ctx.esc(x.order_no)}${ctx.prioBadge(x)}</span><span class="muted">${ctx.esc(x.person || "")}</span></div>`).join("")}</div>` : ""}
          ${ctx.isAdmin() ? `<button id="bsManage">Manage batch orders</button>` : ""}
          ${ctx.remarksHtml(d.remarks) || `<div class="muted">No remarks yet</div>`}${ctx.remarkForm(d.code, "Write a batch update…")}</details>
        </section>`;
      box.querySelectorAll(".scan-extra").forEach((el,i)=>{el.open=!!expanded[i];});
      if (searchFocused) { const input = document.getElementById("pendQ"); input?.focus(); if (cursor !== null) input?.setSelectionRange(cursor,cursor); }
      document.getElementById("bsClose").onclick = () => { ctx.pendQ = ""; ctx.closeBatch(); };
      ctx.bindAddButtons(box);
      const ns = document.getElementById("nsbox");
      if (ns) ns.addEventListener("toggle", () => {
        ctx.pendOpen = ns.open;
        const hint = ns.querySelector("summary .muted"); if (hint) hint.textContent = ns.open ? "Hide order IDs" : "View order IDs ›";
      });
      const pq = document.getElementById("pendQ");
      if (pq) pq.oninput = () => {
        ctx.pendQ = pq.value;
        const pl = document.getElementById("pendList"); pl.innerHTML = ctx.pendRowsHtml(pend); ctx.bindAddButtons(pl);
      };
      const all = document.getElementById("bsAll");
      if (all) all.onclick = async () => {
        if (!confirm(`Receive ${pend.length} labels without scanning?`)) return;
        try { const x = await ctx.rpc("batch_receive_all", { p_token: ctx.T(), p_batch_code: d.code }); ctx.toast(x.received + " labels received"); ctx.beep("ok"); ctx.refreshBatch(); ctx.loadSummary(); }
        catch (e) { ctx.toast(e.message); }
      };
      const mg = document.getElementById("bsManage");
      if (mg) mg.onclick = () => ctx.openBatchManage(d.code, () => ctx.refreshBatch());
      ctx.bindRemarkForms(box, () => ctx.refreshBatch());
    };

  ctx.renderBatchBox = function renderBatchBox() {
      const box = document.getElementById("batchBox"); if (!box) return;
      if (ctx.mode !== "batch") { if (!ctx.batchSession) box.innerHTML = ""; return; }
      const shown = ctx.batchList.slice(0, 30);
      box.innerHTML = `
        <div class="card" style="margin-top:12px">
          <details ${ctx.batchList.length <= 30 ? "open" : ""}>
            <summary class="row between" style="display:flex"><b>${ctx.batchList.length} labels scanned</b><span class="muted">View list</span></summary>
            <div class="list" style="margin-top:8px;max-height:300px;overflow:auto;border:1px solid #F0F1F3">
              ${shown.map((c) => `<div><span class="grow">${ctx.esc(c)}</span><button class="link danger" data-x="${ctx.esc(c)}" aria-label="Remove ${ctx.esc(c)}">✕</button></div>`).join("") || `<div class="muted">No labels yet</div>`}
              ${ctx.batchList.length > 30 ? `<div class="muted">+ ${ctx.batchList.length - 30} more labels in the list</div>` : ""}
            </div>
            ${ctx.batchList.length ? `<button class="link danger" id="bclear" style="margin-top:6px">Clear all</button>` : ""}
          </details>
          <div style="height:10px"></div>
          <button class="primary big" id="bmake" ${ctx.batchList.length ? "" : "disabled"}>${ctx.batchList.length} order batch — create</button>
        </div>`;
      box.querySelectorAll("[data-x]").forEach((b) => b.onclick = () => {
        ctx.batchList = ctx.batchList.filter((c) => c !== b.dataset.x); ctx.store.set("batchList", ctx.batchList); ctx.renderBatchBox();
      });
      const clr = document.getElementById("bclear");
      if (clr) clr.onclick = () => { if (confirm("Clear all labels from the list?")) { ctx.batchList = []; ctx.store.set("batchList", ctx.batchList); ctx.renderBatchBox(); } };
      document.getElementById("bmake").onclick = async () => {
        try {
          const r = await ctx.rpc("create_batch", { p_token: ctx.T(), p_codes: ctx.batchList });
          ctx.batchList = []; ctx.store.set("batchList", ctx.batchList); ctx.renderBatchBox(); ctx.loadSummary();
          ctx.showSlip(r.code, r.count, r.skipped || []); ctx.loadBatchPicker();
        } catch (e) { ctx.toast(e.message); }
      };
    };

  ctx.slipSvg = function slipSvg(code) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      try { window.JsBarcode(svg, code, { format: "CODE128", height: 70, width: 2.4, fontSize: 18, margin: 8 }); } catch (e) {}
      return svg.outerHTML;
    };

  ctx.showSlip = function showSlip(code, count, skipped) {
      const u = ctx.session.user;
      const html = `<div class="slip"><div style="font-size:22px;font-weight:700">${ctx.esc(code)}</div>
        ${ctx.slipSvg(code)}<div style="font-size:20px;font-weight:700">${count} order batch</div>
        <div>${ctx.esc(u.name)} · Order Received · ${ctx.esc(ctx.fmtTime(new Date()))}</div></div>`;
      ctx.$modal.innerHTML = `<div class="sheet"><h1>${count} order batch created</h1>
        <p class="muted">Print this slip for the tray. The next stage can scan it to open the batch.</p>
        ${skipped.length ? `<div class="alert amber"><b>${skipped.length} labels not added:</b>${skipped.map((s) => `<div>${ctx.esc(s.order_no)} – ${ctx.esc(s.message)}</div>`).join("")}</div>` : ""}
        ${html}
        <div class="grid2" style="margin-top:14px"><button id="pclose">Close</button><button class="primary" id="pprint">Print slip</button></div></div>`;
      ctx.$modal.hidden = false;
      document.getElementById("pclose").onclick = () => { ctx.$modal.hidden = true; };
      document.getElementById("pprint").onclick = () => { ctx.$print.innerHTML = html; window.print(); };
    };

  ctx.loadSummary = async function loadSummary() {
      const box = document.getElementById("sum"); if (!box) return;
      const pbox = document.getElementById("prio");
      try {
        const s = await ctx.rpc("my_summary", { p_token: ctx.T() });
        const pr = s.priority || [];
        if (pbox) pbox.innerHTML = pr.length ? `<div class="prio-box">
            <div class="row between"><b>PRIORITY orders (${pr.length}) – process these first</b></div>
            ${pr.slice(0, 10).map((x) => `<div class="prio-item">
              <div>${ctx.lastDigits(x.order_no)}</div>
              <div class="muted">${x.here ? "<b style='color:#B91C1C'>At your stage</b>" : "Incoming · " + ctx.esc(x.stage || "Not scanned") + (x.person ? " – " + ctx.esc(x.person) : "")}${x.priority_note ? " · " + ctx.esc(x.priority_note) : ""}</div>
            </div>`).join("")}
            ${pr.length > 10 ? `<div class="muted">+ ${pr.length - 10} more</div>` : ""}</div>` : "";
        const historyOpen = box.querySelector(".scan-history")?.open;
        box.innerHTML = `
          <details class="scan-extra scan-history" ${historyOpen ? "open" : ""}><summary>Today’s activity & recent scans</summary><div class="grid2" style="margin-top:14px">
            <div class="card stat"><b>${s.taken_today}</b><span>Scanned today</span></div>
            <div class="card stat"><b style="color:#B45309">${s.with_me}</b><span>Last recorded with me</span></div>
          </div>
          <p><a href="#chain">View my pending orders and models</a></p><h2>Recent scans</h2>
          <div class="list">${(s.recent || []).map((x) => `<div><div class="grow"><b>${ctx.esc(x.order_no)}</b>
            <div class="muted">${ctx.esc(x.details || "")}${x.batch ? " · " + ctx.esc(x.batch) : ""}</div></div>
            <span class="muted">${ctx.esc(ctx.fmtTime(x.created_at))}</span></div>`).join("") || `<div class="muted">No scans yet</div>`}</div></details>`;
      } catch (e) { box.innerHTML = `<p class="muted">${ctx.esc(e.message)}</p>`; }
    };
}
