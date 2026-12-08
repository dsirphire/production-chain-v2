// Section module: modules/dashboard/dashboard
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.viewDash = async function viewDash() {
      ctx.$app.innerHTML = `<div class="center muted">Loading…</div>`;
      let selectedBatch="", selectedDate="", batchMode="active", busy=false;
      const load = async () => {
        if(busy)return; busy=true;
        try {
        let d;
        try { d = await ctx.rpc("dashboard", { p_token: ctx.T() }); } catch (e) { return ctx.showError(e); }
        if ((location.hash || "").slice(1) !== "dash") return;
        const pr = d.priority || [];
        ctx.$app.innerHTML = `
          <div class="row between"><div><div class="muted">Live · ${ctx.esc(ctx.fmtTime(new Date()))}</div><h1>Production</h1></div>
            <button id="rf">Refresh</button></div>
          <div class="grid3" style="margin-top:14px">
            <div class="card stat" style="background:#111827;color:#fff"><b>${d.in_progress}</b><span style="color:#D1D5DB">In production</span></div>
            <div class="card stat"><b style="color:#047857">${d.packed_today}</b><span>Shipped today</span></div>
            <div class="card stat"><b style="color:#B91C1C">${d.stuck}</b><span>Delayed</span></div>
          </div>
          <h2>Priority orders (${pr.length})</h2>
          <div class="prio-box" style="margin-top:0">
            ${pr.map((x) => `<div class="prio-item row">
                <div class="grow"><button class="link" style="padding:0" data-go="${ctx.esc(x.order_no)}"><b>${ctx.esc(x.order_no)}</b></button>
                  <div class="muted">${ctx.esc(x.stage || "Not scanned")}${x.person ? " – " + ctx.esc(x.person) : ""}${x.stage_since ? " · " + ctx.esc(ctx.ago(x.stage_since)) + " ago" : ""}${x.priority_note ? " · " + ctx.esc(x.priority_note) : ""}</div></div>
                <button class="link danger" data-unprio="${ctx.esc(x.order_no)}">Remove</button></div>`).join("") || `<div class="muted">No priority orders</div>`}
            <form id="pf" class="row" style="margin-top:10px;flex-wrap:wrap">
              <label for="pcode" style="position:absolute;left:-9999px">Order ID</label>
              <input id="pcode" class="grow" placeholder="Order ID / AWB (comma separated)">
              <input id="pnote" class="grow" placeholder="Reason (optional)">
              <button class="primary">Set priority</button></form>
          </div>
          <section class="card dash-progress"><div class="row between"><div><h1>Batch progress</h1><div class="muted">Original quantity · stage completion · pending orders</div></div><a href="#chain">Full chain</a></div>
          <div class="dash-filters"><label>Batch date (IST)<input type="date" id="dashDate"></label><label>Show<select id="dashMode"><option value="active">Active batches</option><option value="all">All batches</option></select></label><label>Batch<select id="dashBatch"></select></label></div>
          <div id="dashProgressLive" class="muted" role="status"></div><div id="dashProgressRows"></div></section>
          <details class="card dash-current"><summary>Ready order IDs by stage</summary><p class="muted">Orders ready for this stage, not yet scanned. Selected batch only.</p><div id="dashPendingIds">Select a batch above.</div></details>
          ${d.stuck_list.length ? `<h2>Delayed orders</h2><div class="list">${d.stuck_list.map((x) => `<div>
              <div class="grow"><button class="link" style="padding:0" data-go="${ctx.esc(x.order_no)}"><b>${ctx.esc(x.order_no)}</b></button><div class="muted">${ctx.esc(x.stage)} · ${ctx.esc(x.person || "")}</div></div>
              <span style="color:#B91C1C;font-size:13px">${ctx.esc(ctx.ago(x.stage_since))}</span></div>`).join("")}</div>` : ""}
          ${d.flags.length ? `<h2>Problems (flags)</h2><div class="list">${d.flags.map((f) => `<div>
              <div class="grow"><button class="link" style="padding:0" data-go="${ctx.esc(f.order_no)}"><b>${ctx.esc(f.order_no)}</b></button> · ${ctx.esc(f.reason)}<div class="muted">${ctx.esc(f.person || "")} · ${ctx.esc(ctx.fmtTime(f.created_at))}</div></div>
              <button class="link" data-res="${f.id}">Solve</button></div>`).join("")}</div>` : ""}
          <h2>Team conversation</h2>
          <div class="card">${ctx.remarksHtml((d.remarks || []).map((r) => Object.assign({}, r, { batch: r.target }))) || `<div class="muted">No remarks yet</div>`}</div>`;
        const dateEl=document.getElementById("dashDate"), modeEl=document.getElementById("dashMode"), batchEl=document.getElementById("dashBatch"), rowsEl=document.getElementById("dashProgressRows"), liveEl=document.getElementById("dashProgressLive");
        dateEl.value=selectedDate; modeEl.value=batchMode;
        let progressSeq=0, batches=[];
        async function drawProgress(){
          const seq=++progressSeq, code=selectedBatch;
          if(!code){document.getElementById("dashPendingIds").textContent="No matching batches";rowsEl.innerHTML='<p class="muted">No matching batches</p>';return;}
          liveEl.textContent="Updating batch…";
          try{
            const v=await ctx.rpc("chain_batch_progress",{p_token:ctx.T(),p_code:code});
            if(seq!==progressSeq||!rowsEl.isConnected)return;
            const doneState=o=>["imported","scanned","override"].includes(o);
            const total=v.total, shipped=v.orders.filter(o=>o.done).length;
            rowsEl.innerHTML=`<div class="row between dash-batch-title"><div><h1>${ctx.esc(v.code)}</h1><div class="muted">${ctx.esc(ctx.fmtTime(v.created_at))} · ${v.finished_at?"Finished":"Active"}</div></div><button id="dashFullJourney">Full journey</button></div>
            <div class="grid3 dash-totals"><div class="stat"><b>${total}</b><span>Active batch orders</span></div><div class="stat"><b class="dash-green">${shipped}</b><span>Shipped</span></div><div class="stat"><b class="dash-red">${total-shipped}</b><span>Remaining</span></div></div>
            <div class="flow-legend"><span><i class="flow-key done"></i> Done</span><span><i class="flow-key ready"></i> Ready to scan</span><span><i class="flow-key waiting"></i> Waiting</span></div><div class="flow-timeline">${v.stages.map(st=>{const n=v.orders.filter(o=>doneState(ctx.journeyState(o,st))).length,r=v.orders.filter(o=>ctx.journeyState(o,st)==="ready").length,w=v.orders.length-n-r,t=v.orders.length,status=t&&n===t?"complete":r?"ready":"waiting";return `<article class="flow-step ${status}"><span class="flow-node" aria-hidden="true">${status==="complete"?"✓":r?"→":"·"}</span><div class="flow-content"><div class="flow-main"><div class="flow-name"><h2>${ctx.esc(ctx.stageDisplay(st.name))}</h2><span class="muted">${st.position===1?"Automatic import":ctx.esc(st.assigned||"Not assigned")}</span></div><div class="flow-progress"><div class="flow-bar" role="img" aria-label="${n} done, ${r} ready, ${w} waiting"><i class="flow-done" style="width:${t?100*n/t:0}%"></i><i class="flow-ready" style="width:${t?100*r/t:0}%"></i></div><span>${n} / ${t} done</span></div><div class="flow-action"><button class="flow-status ${status}" data-dstage="${st.id}" data-dfilter="${r?"ready":status==="complete"?"done":"waiting"}">${r?`${r} ready`:status==="complete"?"Complete":t?"Waiting":"No orders"}</button><button class="flow-detail" data-dstage="${st.id}" data-dfilter="all">View orders ›</button></div></div></div></article>`;}).join("")}</div>`;
            const pendingBox=document.getElementById("dashPendingIds");if(pendingBox){pendingBox.innerHTML=v.stages.map(st=>{const ready=v.orders.filter(o=>ctx.journeyState(o,st)==="ready");return `<details class="ov-accordion" data-pending-stage="${st.id}"><summary>${ctx.esc(ctx.stageDisplay(st.name))} · ${ctx.esc(st.assigned||"Unassigned")} <b>${ready.length}</b></summary><div class="ov-id-list">${ready.map(o=>`<button class="link" data-pending-code="${ctx.esc(o.code)}">${ctx.esc(o.code)}</button>`).join("")||'<span class="muted">No ready orders</span>'}</div></details>`;}).join("");pendingBox.querySelectorAll("[data-pending-code]").forEach(b=>b.onclick=()=>ctx.goSearch(b.dataset.pendingCode));}
            rowsEl.querySelector("#dashFullJourney").onclick=()=>ctx.openBatchManage(code,load);
            rowsEl.querySelectorAll("[data-dstage]").forEach(b=>b.onclick=()=>ctx.openBatchManage(code,load,Number(b.dataset.dstage),b.dataset.dfilter));
            liveEl.textContent="Live · "+ctx.fmtTime(new Date());
          }catch(e){if(seq===progressSeq&&rowsEl.isConnected)liveEl.textContent="Batch update failed: "+e.message;}
        }
        function choose(){const filtered=batches.filter(b=>(batchMode==="all"||!b.finished_at)&&(!selectedDate||new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(b.created_at))===selectedDate));if(!filtered.some(b=>b.code===selectedBatch))selectedBatch=filtered[0]?.code||"";batchEl.innerHTML=filtered.map(b=>`<option value="${ctx.esc(b.code)}">${ctx.esc(b.label?b.label+" · "+b.code:b.code)} · ${b.total} orders</option>`).join("")||'<option value="">No batches</option>';batchEl.value=selectedBatch;drawProgress();}
        dateEl.onchange=()=>{selectedDate=dateEl.value;choose();};modeEl.onchange=()=>{batchMode=modeEl.value;choose();};batchEl.onchange=()=>{selectedBatch=batchEl.value;drawProgress();};
        try{batches=await ctx.rpc("chain_batches",{p_token:ctx.T()});if(rowsEl.isConnected)choose();}catch(e){if(rowsEl.isConnected)liveEl.textContent=e.message;}
        document.getElementById("rf").onclick = load;
        ctx.$app.querySelectorAll("[data-res]").forEach((b) => b.onclick = async () => {
          try { await ctx.rpc("resolve_flag", { p_token: ctx.T(), p_flag_id: Number(b.dataset.res) }); load(); } catch (e) { ctx.toast(e.message); }
        });
        ctx.$app.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => ctx.goSearch(b.dataset.go));
        ctx.$app.querySelectorAll("[data-manage]").forEach((b) => b.onclick = () => ctx.openBatchManage(b.dataset.manage, load));
        ctx.$app.querySelectorAll("[data-unprio]").forEach((b) => b.onclick = async () => {
          try { await ctx.rpc("set_priority", { p_token: ctx.T(), p_codes: [b.dataset.unprio], p_on: false, p_note: null }); ctx.toast("Priority removed"); load(); }
          catch (e) { ctx.toast(e.message); }
        });
        document.getElementById("pf").onsubmit = async (ev) => {
          ev.preventDefault();
          const codes = ctx.val("pcode").split(/[,\s]+/).filter(Boolean); if (!codes.length) return;
          try { const r = await ctx.rpc("set_priority", { p_token: ctx.T(), p_codes: codes, p_on: true, p_note: ctx.val("pnote") || null }); ctx.toast(r.updated + " orders prioritized"); load(); }
          catch (e) { ctx.toast(e.message); }
        };
        } finally {busy=false;}
      };
      await load();
      if((location.hash||"").slice(1)==="dash")ctx.refreshTimer = setInterval(() => { if (!document.hidden && ctx.$modal.hidden && !document.activeElement.matches("input,select,textarea") && !ctx.$app.querySelector(".ov-accordion[open], .dash-current[open]")) load(); }, 15000);
    };
}
