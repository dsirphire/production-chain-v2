// Section module: modules/admin/batches
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.adminManageBatches = async function adminManageBatches(){
      const box=document.getElementById("ab");
      box.innerHTML=`<section class="bm-page"><div class="bm-head"><div><h2>Manage batches</h2><p class="muted">View production progress and manage labels.</p></div><button class="primary" id="bmCreate">+ Create batch</button></div><p class="muted bm-note">Create batch opens the existing CSV import. Independent custom workflows require a backend upgrade.</p><div class="bm-filter"><input id="bmSearch" placeholder="Search batch name or code" aria-label="Search batches"><select id="bmStatus" aria-label="Batch status"><option value="all">All batches</option><option value="open">Open</option><option value="finished">Finished</option></select></div><div id="manageRows" class="bm-grid">Loading…</div><details class="bm-archive card"><summary>Removal history</summary><p class="muted">Archived orders cannot be imported again.</p><button id="removedExport">Export removal history</button><div id="removedRows">Loading…</div></details></section>`;
      box.querySelector("#bmCreate").onclick=()=>{ctx.adminTab="import";ctx.viewAdmin();};
      try{const [batches,archive]=await Promise.all([ctx.rpc("chain_batches",{p_token:ctx.T()}),ctx.rpc("admin_removed_list",{p_token:ctx.T()})]);if(!box.isConnected||!box.querySelector("#manageRows"))return;
        const list=box.querySelector("#manageRows");
        if(!Array.isArray(batches))throw new Error("Batch list unavailable");
        function renderCards(){
          const q=box.querySelector("#bmSearch").value.trim().toLowerCase(), status=box.querySelector("#bmStatus").value;
          const filtered=batches.filter(b=>String((b.label||"")+" "+b.code).toLowerCase().includes(q)&&(status==="all"||(status==="finished")===Boolean(b.finished_at)));
          list.innerHTML=filtered.map(b=>`<article class="card bm-card"><div class="bm-card-head"><div><div class="bm-code">${ctx.esc(b.code)}</div><h3>${ctx.esc(b.label||b.code)}</h3><div class="muted">${ctx.esc(ctx.fmtTime(b.created_at))}</div></div><span class="bm-status ${b.finished_at?"finished":""}">${b.finished_at?"Finished":"Open"}</span></div><div class="bm-total"><strong>${ctx.esc(b.total??"—")}</strong> <span>active orders</span></div><div class="bm-progress" hidden></div><div class="bm-actions"><button class="bm-view" data-workflow="${ctx.esc(b.code)}" aria-expanded="false">View workflow</button><details class="bm-menu"><summary>Actions ▾</summary><div><button data-name="${ctx.esc(b.code)}">Rename</button><button data-remove="${ctx.esc(b.code)}">Remove order</button><button class="danger" data-delete="${ctx.esc(b.code)}">Delete batch</button></div></details></div><div class="bm-workflow" hidden></div></article>`).join("")||'<p class="muted">No matching batches.</p>';
          bindCards();
        }
        function bindCards(){
        const action=async(b,whole)=>{const order=whole?null:prompt("Order ID or AWB to remove from "+b);if(!whole&&!order?.trim())return;const reason=prompt("Reason for removal (required)");if(!reason?.trim())return;if(!confirm(whole?"Delete this batch and archive all its orders?":"Remove order "+order+" from this batch and archive it?"))return;try{await ctx.rpc("admin_remove_from_chain",{p_token:ctx.T(),p_code:b,p_order:order,p_reason:reason,p_whole:whole});ctx.toast("Removal saved");ctx.adminManageBatches();}catch(e){ctx.toast(e.message);}};
        list.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>action(b.dataset.remove,false));list.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>action(b.dataset.delete,true));list.querySelectorAll("[data-name]").forEach(b=>b.onclick=async()=>{const name=prompt("Batch display name");if(!name?.trim())return;try{await ctx.rpc("admin_batch_label",{p_token:ctx.T(),p_code:b.dataset.name,p_label:name});ctx.adminManageBatches();}catch(e){ctx.toast(e.message);}});
        list.querySelectorAll("[data-workflow]").forEach(btn=>btn.onclick=async()=>{
          const card=btn.closest(".bm-card"), panel=card.querySelector(".bm-workflow"), progress=card.querySelector(".bm-progress");
          if(!panel.hidden){panel.hidden=true;btn.setAttribute("aria-expanded","false");btn.textContent="View workflow";return;}
          panel.hidden=false;btn.setAttribute("aria-expanded","true");btn.textContent="Hide workflow";
          if(panel.dataset.loaded)return;
          panel.textContent="Loading workflow…";btn.disabled=true;
          try{
            const v=await ctx.rpc("chain_batch_progress",{p_token:ctx.T(),p_code:btn.dataset.workflow});
            if(!panel.isConnected)return;
            if(!Array.isArray(v.stages)||!Array.isArray(v.orders))throw new Error("Workflow unavailable");
            const total=v.orders.length,shipped=v.orders.filter(o=>o.done).length;
            progress.hidden=false;progress.innerHTML=`<div class="bm-progress-caption"><span>${shipped} shipped</span><span>${total-shipped} not shipped</span></div><div class="bm-track" role="img" aria-label="${shipped} of ${total} shipped"><i style="width:${total?100*shipped/total:0}%"></i></div>`;
            const stages=[...v.stages].sort((a,b)=>Number(a.position)-Number(b.position));
            panel.innerHTML=stages.map((stage,i)=>`<div class="bm-stage"><span class="bm-node">${i+1}</span><div><b>${ctx.esc(ctx.stageDisplay(stage.name))}</b><small>${ctx.esc(stage.assigned||"Not assigned")}${stage.limit_hours!=null?" · "+ctx.esc(stage.limit_hours)+"h":""}</small></div></div>`).join("")||"No stages returned";
            panel.dataset.loaded="1";
          }catch(e){panel.textContent=e.message;}finally{btn.disabled=false;}
        });
        }
        box.querySelector("#bmSearch").oninput=renderCards;box.querySelector("#bmStatus").onchange=renderCards;renderCards();
        box.querySelector("#removedRows").innerHTML='<h3>Removed orders ('+archive.orders.length+')</h3>'+archive.orders.map(o=>`<article class="card"><b>#${ctx.esc(o.order_no||o.awb)}</b> · ${ctx.esc(o.action)}<p>${ctx.esc(o.details||"Model not imported")}</p><p>${ctx.esc(o.batch_label||o.batch_code)} · ${ctx.esc(o.actor_name)} · ${ctx.esc(ctx.fmtTime(o.removed_at))}</p><p>Reason: ${ctx.esc(o.reason)}</p></article>`).join("")+'<h3>Deleted batches ('+archive.batches.length+')</h3>'+archive.batches.map(b=>`<article class="card"><b>${ctx.esc(b.batch_label||b.batch_code)}</b><p>${ctx.esc(b.actor_name)} · ${ctx.esc(ctx.fmtTime(b.removed_at))}</p><p>Reason: ${ctx.esc(b.reason)}</p></article>`).join("");box.querySelector("#removedExport").onclick=()=>ctx.downloadChain("removal-history.json",JSON.stringify(archive,null,2),"application/json");
      }catch(e){if(box.isConnected)box.querySelector("#manageRows").textContent=e.message;}
    };
}
