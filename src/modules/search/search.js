// Section module: modules/search/search
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.viewSearch = function viewSearch() {
      const last = ctx.store.get("lastSearch") || "";
      ctx.$app.innerHTML = `
        <h1>Order search</h1>
        <form id="sf" class="row" style="margin-top:12px">
          <label for="q" style="position:absolute;left:-9999px">Order ID or AWB</label>
          <input id="q" class="grow" placeholder="Order ID or AWB" value="${ctx.esc(last)}" autocomplete="off">
          <button class="primary">Search</button>
        </form><div id="sr"></div>`;
      const go = async () => {
        const q = ctx.val("q"); if (!q) return;
        ctx.store.set("lastSearch", q);
        const box = document.getElementById("sr");
        box.innerHTML = `<div class="center muted">Searching…</div>`;
        try {
          const o = await ctx.rpc("order_search", { p_token: ctx.T(), p_code: q });
          const ev = o.events || [], code = o.order_no || o.awb;
          const status = o.cancelled ? `<span class="chip" style="background:#FEF2F2;color:#B91C1C">Cancelled</span>`
            : `<span class="chip ${o.done ? "" : "blue"}">${o.done ? "Shipped" : "Last stage: " + ctx.esc(ctx.stageDisplay(o.current_stage))}</span>`;
          box.innerHTML = `
            <div class="card" style="margin-top:14px">
              ${o.priority ? `<div class="prio-banner">PRIORITY${o.priority_note ? " – " + ctx.esc(o.priority_note) : ""}</div>` : ""}
              <div class="row between"><h1>${ctx.esc(code)}</h1>${status}</div>
              <div class="muted" style="margin-top:4px">${o.awb ? "AWB " + ctx.esc(o.awb) : ""} ${o.details ? "· " + ctx.esc(o.details) : ""}</div>
              ${o.current_user && !o.cancelled ? `<div style="margin-top:8px">Last recorded with: <b>${ctx.esc(o.current_user)}</b> · ${ctx.esc(ctx.ago(o.stage_since))} ago</div>` : ""}
            </div>
            ${ctx.isAdmin() ? `<div class="card" style="margin-top:10px;border:1px solid #DDD6FE">
                <b style="color:#5B21B6">Admin control</b>
                <div class="row" style="margin-top:8px;flex-wrap:wrap">
                  <label for="as" style="position:absolute;left:-9999px">Target stage</label>
                  <select id="as" class="grow">${ctx.stageOptions(o.all_stages || [], ctx.nextStageId(o.all_stages || [], o.current_stage))}</select>
                  <input id="an" class="grow" placeholder="Override reason required">
                  <button class="primary" id="ago">Send</button></div>
                <div class="row" style="margin-top:8px">
                  <button id="aprio" class="grow">${o.priority ? "Remove priority" : "Set priority"}</button></div>
              </div>` : ""}
            <h2>Timeline</h2>
            <div class="card timeline">${ev.map((e, i) => `<div>
                <div><div class="dot ${i === ev.length - 1 && !o.done ? "now" : ""}"></div>${i < ev.length - 1 ? '<div class="bar"></div>' : ""}</div>
                <div class="item"><b>${ctx.esc(ctx.stageDisplay(e.stage))} – ${ctx.esc(e.person)}</b>
                  <div class="muted">${ctx.esc(ctx.fmtTime(e.created_at))}${e.batch ? " · " + ctx.esc(e.batch) : ""}</div></div></div>`).join("") || `<div class="muted">No scans yet</div>`}</div>
            ${(o.batches || []).length ? `<p class="muted">Batch: ${o.batches.map(ctx.esc).join(", ")}</p>` : ""}
            <h2>Remarks</h2>
            <div class="card">${ctx.remarksHtml(o.remarks) || `<div class="muted">No remarks</div>`}${ctx.remarkForm(code, "Write an order remark…")}</div>
            ${(o.flags || []).length ? `<h2>Flags</h2><div class="list">${o.flags.map((f) => `<div><div class="grow">${ctx.esc(f.reason)}
              <div class="muted">${ctx.esc(f.person || "")} · ${ctx.esc(ctx.fmtTime(f.created_at))}</div></div>
              <span class="muted">${f.resolved ? "Solved" : "Open"}</span></div>`).join("")}</div>` : ""}`;
          ctx.bindRemarkForms(box, () => go());
          const ag = document.getElementById("ago");
          if (ag) ag.onclick = async () => {
            try { if (await ctx.doAdminMove([code], ctx.val("as"), ctx.val("an"), null)) go(); } catch (e) { ctx.toast(e.message); }
          };
          const ap = document.getElementById("aprio");
          if (ap) ap.onclick = async () => {
            try {
              await ctx.rpc("set_priority", { p_token: ctx.T(), p_codes: [code], p_on: !o.priority, p_note: o.priority ? null : (ctx.val("an") || null) });
              ctx.toast(o.priority ? "Priority removed" : "Priority set"); go();
            } catch (e) { ctx.toast(e.message); }
          };
        } catch (e) { box.innerHTML = `<div class="result err">${ctx.esc(e.message)}</div>`; }
      };
      document.getElementById("sf").onsubmit = (ev) => { ev.preventDefault(); go(); };
      if (last) go();
    };
}
