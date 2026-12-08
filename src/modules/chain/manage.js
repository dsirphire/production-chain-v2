// Section module: modules/chain/manage
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.nextStageId = function nextStageId(stages, curName) {
      const i = stages.findIndex((s) => s.name === curName);
      const n = stages[i + 1] || stages[i] || stages[0];
      return n ? n.id : null;
    };

  ctx.stageOptions = function stageOptions(stages, sel) {
      return stages.map((s) => `<option value="${s.id}" ${s.id === sel ? "selected" : ""}>${ctx.esc(ctx.stageDisplay(s.name))}</option>`).join("");
    };

  ctx.doAdminMove = async function doAdminMove(codes, stageVal, note, batchCode) {
      if (!ctx.isAdmin()) throw new Error("Admin only");
      if (!note || !note.trim()) throw new Error("Override reason required");
      const isCancel = stageVal === "cancel";
      const what = codes.length === 1 ? codes[0] : codes.length + " orders";
      if (!confirm(isCancel ? `${what} — cancel these orders?` : `${what} — move to the selected stage?`)) return false;
      const r = await ctx.rpc("admin_move", { p_token: ctx.T(), p_codes: codes, p_stage_id: isCancel ? null : Number(stageVal),
        p_note: note || null, p_batch_code: batchCode || null });
      ctx.toast(r.moved + " orders updated" + ((r.missing || []).length ? " · not found: " + r.missing.join(", ") : ""));
      return true;
    };

  ctx.closeModal = function closeModal() { clearInterval(ctx.journeyTimer); ctx.journeyGeneration++; ctx.$modal.hidden = true; ctx.$modal.innerHTML = ""; };

  ctx.loadBatchPicker = async function loadBatchPicker(){
      const box=document.getElementById("myBatches"); if(!box)return;
      try { const rows=await ctx.rpc("chain_batches",{p_token:ctx.T()}); if(!box.isConnected)return;
        const oldDate=box.querySelector("#batchDateFilter")?.value||"";
        box.innerHTML=`<h2>Day-wise batches</h2><div class="card"><input id="batchDateFilter" type="date"><div id="batchPickerRows"></div></div>`;
        const draw=()=>{const date=box.querySelector("#batchDateFilter").value; const list=box.querySelector("#batchPickerRows");
          list.innerHTML=rows.filter(b=>!date||new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(b.created_at))===date).map(b=>`<div class="card"><b>${ctx.esc(b.code)}</b> · ${ctx.esc(ctx.fmtTime(b.created_at))}<div>${b.total} total · ${b.shipped} shipped · ${b.total-b.shipped} pending</div><button data-progress="${ctx.esc(b.code)}">Done / Pending journey</button> ${b.finished_at?"Finished":`<button data-open-batch="${ctx.esc(b.code)}">Open for scanning</button>`}</div>`).join("")||"No batches";
          list.querySelectorAll("[data-progress]").forEach(b=>b.onclick=()=>ctx.openBatchManage(b.dataset.progress));
          list.querySelectorAll("[data-open-batch]").forEach(b=>b.onclick=()=>{ctx.mode="single";ctx.batchSession=b.dataset.openBatch;ctx.store.set("batchSession",ctx.batchSession);ctx.batchData=null;ctx.viewScan();});};
        box.querySelector("#batchDateFilter").value=oldDate;box.querySelector("#batchDateFilter").onchange=draw;draw();
      }catch(e){box.textContent=e.message;}
    };

  ctx.journeyState = function journeyState(o,s) {
      if (s.position===1) return "imported";
      if(o.position>=s.position) return o.scanned.includes(s.id)?"scanned":"override";
      return o.position===s.position-1?"ready":"waiting";
    };

  ctx.journeyTimer = undefined;
  ctx.journeyGeneration = 0;

  ctx.openBatchManage = async function openBatchManage(code, after, initialStage, initialFilter) {
      clearInterval(ctx.journeyTimer); const gen=++ctx.journeyGeneration;
      let v; try{v=await ctx.rpc("chain_batch_progress",{p_token:ctx.T(),p_code:code});}catch(e){return ctx.toast(e.message);}
      if(gen!==ctx.journeyGeneration)return;
      const stage=initialStage||v.my_stage||v.stages[0].id;
      ctx.$modal.innerHTML=`<div class="sheet journey"><div class="row between"><h1>${ctx.esc(v.code)}</h1><button id="mclose">Close</button></div><p class="muted">${ctx.esc(ctx.fmtTime(v.created_at))} · Original batch: <b>${v.total} orders</b> · ${v.finished_at?"Finished":"Active"}</p><div id="journeyLive" class="muted"></div><div id="progressCounts"></div><h2>Order details</h2><label>Stage</label><select id="progressStage">${v.stages.map(s=>`<option value="${s.id}" ${s.id===stage?"selected":""}>${ctx.esc(ctx.stageDisplay(s.name))}</option>`).join("")}</select><label>Filter</label><select id="progressFilter">${[["pending","Pending (all)"],["ready","Ready to scan"],["waiting","Waiting previous stage"],["done","Done (including overrides)"],["scanned","Physical scans"],["override","Admin override / bypass"],["held","Currently at stage"],["all","All orders"]].map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select><label>Scanned by (for done list)</label><select id="journeyPerson"><option value="">All employees</option></select><input id="progressQuery" placeholder="Search model, order, AWB, holder"><div id="progressRows"></div>${ctx.isAdmin()&&!v.finished_at?`<h2>Admin override</h2><input id="overrideCodes" placeholder="Order ID / AWB (comma separated)"><select id="overrideStage">${ctx.stageOptions(v.stages)}</select><input id="overrideReason" placeholder="Reason required"><button id="overrideGo" class="primary">Override selected orders</button>`:""}</div>`;
      ctx.$modal.hidden=false; const get=id=>document.getElementById(id); get("mclose").onclick=ctx.closeModal; get("progressFilter").value=initialFilter||"pending";
      const done=st=>["scanned","override","imported"].includes(st);
      function people(){const sel=get("journeyPerson"),old=sel.value,s=v.stages.find(s=>s.id===Number(get("progressStage").value));const names=new Map();v.orders.forEach(o=>(o.history||[]).filter(e=>!e.undone&&e.stage_id===s.id).forEach(e=>names.set(e.user_id,e.person)));sel.innerHTML='<option value="">All employees</option>'+Array.from(names,([id,n])=>`<option value="${id}">${ctx.esc(n)}</option>`).join("");if(names.has(Number(old)))sel.value=old;}
      function draw(){const s=v.stages.find(s=>s.id===Number(get("progressStage").value));if(!s)return;const f=get("progressFilter").value,q=get("progressQuery").value.toLowerCase(),person=get("journeyPerson").value;const rows=v.orders.filter(o=>{const st=ctx.journeyState(o,s);return (f==="all"||f===st||(f==="pending"&&!done(st))||(f==="done"&&done(st))||(f==="held"&&o.position===s.position&&!o.done))&&(!person||(o.history||[]).some(e=>!e.undone&&e.stage_id===s.id&&String(e.user_id)===person))&&JSON.stringify(o).toLowerCase().includes(q);});get("progressRows").innerHTML=`<h2>${rows.length} orders · ${ctx.esc(ctx.stageDisplay(s.name))}</h2>`+rows.map(o=>`<div class="card journey-order"><button class="link" data-journey-order="${ctx.esc(o.code)}"><b>${ctx.esc(o.code)}</b></button> · ${ctx.esc(o.details||"Model not imported")}<div class="muted">AWB: ${ctx.esc(o.awb||"—")} · ${ctx.esc(ctx.journeyState(o,s))}</div><div>Last recorded: ${ctx.esc(o.stage||"Unscanned")} · ${ctx.esc(o.holder||"Unassigned")} · ${ctx.esc(ctx.fmtTime(o.stage_since))}</div><details><summary>Full order journey</summary>${(o.history||[]).map(e=>`<div class="journey-event"><b>${ctx.esc((v.stages.find(t=>t.id===e.stage_id)||{}).name||"Stage")}</b> · ${ctx.esc(e.person)}<div class="muted">${ctx.esc(ctx.fmtTime(e.at))} · ${e.undone?"Undone":e.override?"Admin override":(v.stages.find(t=>t.id===e.stage_id)||{}).position===1?"Automatic import":"Barcode scan"}</div></div>`).join("")||"No history"}</details></div>`).join("")||`<p class="muted">No matching orders</p>`;get("progressRows").querySelectorAll("[data-journey-order]").forEach(b=>b.onclick=()=>{ctx.closeModal();ctx.goSearch(b.dataset.journeyOrder);});}
      function counts(){const open=[...get("progressCounts").querySelectorAll("details[open]")].map(d=>d.dataset.stage);get("progressCounts").innerHTML=v.stages.map(s=>{const n=v.orders.filter(o=>done(ctx.journeyState(o,s))).length,r=v.orders.filter(o=>ctx.journeyState(o,s)==="ready").length,w=v.orders.length-n-r,ov=v.orders.filter(o=>ctx.journeyState(o,s)==="override").length;const actors=new Map((s.people||[]).map(p=>[p.id,{name:p.name,assigned:true,codes:new Set()}]));v.orders.forEach(o=>(o.history||[]).filter(e=>e.stage_id===s.id&&!e.undone&&!e.override).forEach(e=>{if(!actors.has(e.user_id))actors.set(e.user_id,{name:e.person,codes:new Set()});actors.get(e.user_id).codes.add(o.code);}));const total=v.orders.length,status=total&&n===total?"complete":r?"ready":"waiting";return `<div class="flow-step ${status}"><span class="flow-node" aria-hidden="true">${status==="complete"?"✓":r?"→":"·"}</span><div class="flow-content"><div class="flow-main"><div class="flow-name"><h2>${ctx.esc(ctx.stageDisplay(s.name))}</h2><span class="muted">${s.position===1?"Automatic import":ctx.esc(s.assigned||"Not assigned")}</span></div><div class="flow-progress"><div class="flow-bar" role="img" aria-label="${n} done, ${r} ready, ${w} waiting"><i class="flow-done" style="width:${total?100*n/total:0}%"></i><i class="flow-ready" style="width:${total?100*r/total:0}%"></i></div><span>${n} / ${total} done</span></div><div class="flow-action"><button class="flow-status ${status}" data-js="${s.id}" data-jf="${r?"ready":status==="complete"?"done":"waiting"}">${r?`${r} ready`:status==="complete"?"Complete":total?"Waiting":"No orders"}</button><button class="flow-detail" data-js="${s.id}" data-jf="all">View orders ›</button></div></div><details class="flow-more" data-stage="${s.id}"><summary>Stage details</summary><div class="journey-actions">${[["done",n,"Done"],["pending",total-n,"Pending"],["ready",r,"Ready"],["waiting",w,"Waiting"],["held",v.orders.filter(o=>o.position===s.position&&!o.done).length,"Here"],["override",ov,"Override"]].map(([k,c,l])=>`<button data-js="${s.id}" data-jf="${k}"><b>${c}</b> ${l}</button>`).join("")}</div>${Array.from(actors,([id,p])=>`<div class="journey-person"><b>${ctx.esc(p.name)}</b> · ${p.assigned?"Assigned":"Past scanner"} · <button class="link" data-js="${s.id}" data-jf="done" data-jp="${id}">${p.codes.size} recorded</button>${p.assigned?` · <button class="link" data-js="${s.id}" data-jf="pending">${total-n} shared stage pending</button>`:""}</div>`).join("")}</details></div></div>`;}).join("");get("progressCounts").querySelectorAll("details").forEach(d=>d.open=open.includes(d.dataset.stage));get("progressCounts").querySelectorAll("[data-js]").forEach(b=>b.onclick=()=>{get("progressStage").value=b.dataset.js;get("progressFilter").value=b.dataset.jf;people();get("journeyPerson").value=b.dataset.jp||"";draw();get("progressRows").scrollIntoView({block:"start",behavior:"smooth"});});}
      get("progressStage").onchange=()=>{people();draw();};get("progressFilter").onchange=()=>{get("journeyPerson").value="";draw();};get("journeyPerson").onchange=draw;get("progressQuery").oninput=draw;people();counts();draw();get("journeyLive").textContent="Updated: "+ctx.fmtTime(new Date());
      let busy=false;async function refresh(){if(busy||gen!==ctx.journeyGeneration||ctx.$modal.hidden)return;busy=true;try{const next=await ctx.rpc("chain_batch_progress",{p_token:ctx.T(),p_code:code});if(gen!==ctx.journeyGeneration||ctx.$modal.hidden)return;const changed=JSON.stringify(next)!==JSON.stringify(v);v=next;if(changed){people();counts();draw();}get("journeyLive").textContent="Live · "+ctx.fmtTime(new Date());}catch(e){if(gen===ctx.journeyGeneration&&get("journeyLive"))get("journeyLive").textContent="Refresh failed — last data shown";}finally{busy=false;}}
      if(initialFilter)get("progressRows").scrollIntoView({block:"start"});
      ctx.journeyTimer=setInterval(()=>{if(!document.hidden)refresh();},10000);
      if(get("overrideGo"))get("overrideGo").onclick=async()=>{try{const codes=get("overrideCodes").value.toUpperCase().split(/[,\s]+/).filter(Boolean);if(!codes.length)return ctx.toast("Enter order ID / AWB");if(await ctx.doAdminMove(codes,get("overrideStage").value,get("overrideReason").value,v.code)){if(after)after();await refresh();}}catch(e){ctx.toast(e.message);}};
    };

  ctx.goSearch = function goSearch(code) {
      ctx.store.set("lastSearch", code);
      if ((location.hash || "").slice(1) === "search") ctx.viewSearch(); else location.hash = "#search";
    };
}
