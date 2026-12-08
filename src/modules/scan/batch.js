// Section module: modules/scan/batch
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.refreshBatch = async function refreshBatch() {
      if (!ctx.batchSession) return;
      try { ctx.batchData = await ctx.rpc("batch_open", { p_token: ctx.T(), p_code: ctx.batchSession }); }
      catch (e) { ctx.toast(e.message); ctx.batchSession = null; ctx.batchData = null; ctx.store.del("batchSession"); }
      ctx.renderBatchSession();
    };

  ctx.closeBatch = function closeBatch() {
      ctx.batchSession = null; ctx.batchData = null; ctx.store.del("batchSession");
      ctx.lastResult = null; ctx.renderLastResult(); ctx.renderBatchSession(); ctx.setHint();
    };

  ctx.SHOW_ROWS = 50;

  ctx.pendOpen = true;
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
      const f = ctx.filterList(pend, ctx.pendQ), shown = f.slice(0, ctx.SHOW_ROWS);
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
      if (!ctx.batchSession || !d) { box.innerHTML = ""; return; }
      const pend = d.pending || [], recv = d.received || [], behind = d.behind || [];
      const behindN = behind.reduce((a, x) => a + x.n, 0);
      box.innerHTML = `
        <div class="card" style="margin-top:12px;border:2px solid #2563EB">
          <div class="row between"><div><div class="muted">Active scanning batch</div><h1>${ctx.esc(d.code)}</h1></div>
            <button id="bsClose">Close scanning session</button></div>
          <div class="muted" style="margin-top:4px"><b style="color:#111827">${d.total} order batch</b> created · ${ctx.esc(d.created_by || "")}${d.created_stage ? " (" + ctx.esc(d.created_stage) + ")" : ""} · ${ctx.esc(ctx.fmtTime(d.created_at))}</div>
          <div class="grid3" style="margin-top:12px">
            <div class="card stat" style="background:#ECFDF5"><b style="color:#047857">${recv.length + Number(d.ahead || 0)}</b><span>Stage reached (incl. ahead)</span></div>
            <div class="card stat" style="background:#FEF2F2"><b style="color:#B91C1C">${pend.length}</b><span>Not scanned</span></div>
            <div class="card stat" style="background:#F3F4F6"><b>${d.ahead}</b><span>Moved ahead</span></div>
          </div>
          ${behindN ? `<details class="alert amber">
              <summary><b>${behindN} labels waiting upstream</b> – not ready for your stage (view)</summary>
              ${behind.map((x) => `<div style="margin-top:6px"><b>${ctx.esc(x.person || x.stage)}</b> (${ctx.esc(x.stage)}) holds ${x.n}:
                <div class="muted">${(x.orders || []).slice(0, 100).map(ctx.esc).join(", ")}${x.n > 100 ? " … +" + (x.n - 100) + " more" : ""}</div></div>`).join("")}
            </details>` : ""}
          ${pend.length ? `
            <details class="nsbox" id="nsbox" ${ctx.pendOpen ? "open" : ""}>
              <summary><span class="ns-dot"></span>${pend.length} label NOT SCANNED <span class="muted">(${ctx.pendOpen ? "close" : "open"})</span></summary>
              <p class="muted" style="margin:8px 0 6px">${ctx.esc(d.prev_stage || "Previous stage")} labels. Search by the <b>last 4 digits</b> to locate a label.</p>
              <label for="pendQ" style="position:absolute;left:-9999px">Find label</label>
              <input id="pendQ" inputmode="search" placeholder="Search order, AWB or model" value="${ctx.esc(ctx.pendQ)}" autocomplete="off">
              <div class="list notscanned" id="pendList" style="margin-top:8px;max-height:380px;overflow:auto">${ctx.pendRowsHtml(pend)}</div>
            </details>
            <div style="height:10px"></div>
            <p class="muted">Each order must be scanned individually.</p>`
          : `<div class="result ok"><div class="t">${recv.length ? "No ready orders remaining" : "No labels ready for your stage yet"}</div></div>`}
          ${recv.length ? `<details style="margin-top:10px"><summary class="muted">Currently recorded at my stage (${recv.length}) view</summary>
              <div class="list" style="margin-top:6px;border:1px solid #F0F1F3;max-height:300px;overflow:auto">${recv.slice(0, 100).map((x) => `<div><span class="grow">${ctx.esc(x.order_no)}${ctx.prioBadge(x)}</span><span class="muted">${ctx.esc(x.person || "")}</span></div>`).join("")}
              ${recv.length > 100 ? `<div class="muted">+ ${recv.length - 100} more</div>` : ""}</div></details>` : ""}
          ${ctx.isAdmin() ? `<button id="bsManage" style="margin-top:10px;width:100%">Manage batch orders</button>` : ""}
          <div style="margin-top:14px;font-weight:600">Batch remarks</div>
          ${ctx.remarksHtml(d.remarks) || `<div class="muted">No remarks yet</div>`}
          ${ctx.remarkForm(d.code, "Write a batch update…")}
        </div>`;
      document.getElementById("bsClose").onclick = () => { ctx.pendQ = ""; ctx.closeBatch(); };
      ctx.bindAddButtons(box);
      const ns = document.getElementById("nsbox");
      if (ns) ns.addEventListener("toggle", () => {
        ctx.pendOpen = ns.open;
        const hint = ns.querySelector("summary .muted"); if (hint) hint.textContent = "(" + (ctx.pendOpen ? "close" : "open") + ")";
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
        box.innerHTML = `
          <div class="grid2" style="margin-top:14px">
            <div class="card stat"><b>${s.taken_today}</b><span>Scanned today</span></div>
            <div class="card stat"><b style="color:#B45309">${s.with_me}</b><span>Last recorded with me</span></div>
          </div>
          <p><a href="#chain">View my pending orders and models</a></p><h2>Recent scans</h2>
          <div class="list">${(s.recent || []).map((x) => `<div><div class="grow"><b>${ctx.esc(x.order_no)}</b>
            <div class="muted">${ctx.esc(x.details || "")}${x.batch ? " · " + ctx.esc(x.batch) : ""}</div></div>
            <span class="muted">${ctx.esc(ctx.fmtTime(x.created_at))}</span></div>`).join("") || `<div class="muted">No scans yet</div>`}</div>`;
      } catch (e) { box.innerHTML = `<p class="muted">${ctx.esc(e.message)}</p>`; }
    };
}
