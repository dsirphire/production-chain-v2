// Section module: modules/admin/stages
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.adminStages = function adminStages(d) {
      const box = document.getElementById("ab");
      box.innerHTML = `
        <h2>Production sequence</h2><p class="muted">Reorder the middle stages between batches. Order Received is first and Shipped is last. Finish or remove all active batches before saving.</p><div id="sequenceEditor"></div>
        <div class="list">${d.stages.map((s, i) => `<div style="${s.active ? "" : "opacity:.5"}">
            <span class="badge">${i + 1}</span>
            <div class="grow"><b>${ctx.esc(ctx.stageDisplay(s.name))}</b><div class="muted">Limit ${ctx.esc(s.limit_hours)} hours${s.active ? "" : " · Inactive"}</div></div>
            
            
            <button class="link" data-edit="${s.id}">Edit</button></div>`).join("")}</div>
        <form id="sf" class="card" style="margin-top:14px">
          <b id="sfTitle">Select a stage above to edit its time limit</b>
          <input type="hidden" id="sid">
          <label for="sname">Name</label><input id="sname" required readonly>
          <label for="slimit">Delay threshold (hours)</label><input id="slimit" type="number" step="0.5" value="24">
          <label class="row" style="color:var(--ink)"><input id="sactive" type="checkbox" checked disabled style="width:20px;min-height:20px"> Active</label>
          <div class="grid2" style="margin-top:10px"><button type="button" id="sreset">Clear</button><button class="primary">Save</button></div>
        </form>`;
      const sequence=d.stages.filter(s=>s.active).sort((a,b)=>a.position-b.position);const editor=box.querySelector("#sequenceEditor");function renderSequence(){editor.innerHTML=sequence.map((s,i)=>`<div class="pc-seq-row"><b>${i+1}. ${ctx.esc(ctx.stageDisplay(s.name))}</b><button data-seq="${i}" data-dir="-1" ${i<=1||i===sequence.length-1?"disabled":""}>↑</button><button data-seq="${i}" data-dir="1" ${i===0||i>=sequence.length-2?"disabled":""}>↓</button></div>`).join("")+'<button id="saveSequence" class="primary">Save stage sequence</button>';editor.querySelectorAll("[data-seq]").forEach(b=>b.onclick=()=>{const i=Number(b.dataset.seq),j=i+Number(b.dataset.dir);if(j<=0||j>=sequence.length-1||i<=0||i>=sequence.length-1)return;[sequence[i],sequence[j]]=[sequence[j],sequence[i]];renderSequence();});editor.querySelector("#saveSequence").onclick=async()=>{if(!confirm("Apply this sequence to future batches?"))return;try{await ctx.rpc("admin_stage_sequence",{p_token:ctx.T(),p_ids:sequence.map(s=>s.id)});ctx.toast("Sequence saved");ctx.viewAdmin();}catch(e){ctx.toast(e.message);}};}renderSequence();
      const move = async (id, dir) => { try { await ctx.rpc("move_stage", { p_token: ctx.T(), p_id: id, p_dir: dir }); ctx.viewAdmin(); } catch (e) { ctx.toast(e.message); } };
      box.querySelectorAll("[data-up]").forEach((b) => b.onclick = () => move(Number(b.dataset.up), -1));
      box.querySelectorAll("[data-down]").forEach((b) => b.onclick = () => move(Number(b.dataset.down), 1));
      box.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => {
        const s = d.stages.find((x) => x.id === Number(b.dataset.edit));
        document.getElementById("sfTitle").textContent = "Edit: " + s.name;
        document.getElementById("sid").value = s.id; document.getElementById("sname").value = s.name;
        document.getElementById("slimit").value = s.limit_hours; document.getElementById("sactive").checked = s.active;
        document.getElementById("sf").scrollIntoView({ behavior: "smooth" });
      });
      document.getElementById("sreset").onclick = () => ctx.viewAdmin();
      document.getElementById("sf").onsubmit = async (ev) => {
        ev.preventDefault();
        const id = ctx.val("sid"); if(!id)return ctx.toast("Select an existing stage first");
        try {
          await ctx.rpc("save_stage", { p_token: ctx.T(), p_id: id ? Number(id) : null, p_name: ctx.val("sname"),
            p_limit: Number(ctx.val("slimit") || 24), p_active: document.getElementById("sactive").checked });
          ctx.toast("Stage saved"); ctx.viewAdmin();
        } catch (e) { ctx.toast(e.message); }
      };
    };
}
