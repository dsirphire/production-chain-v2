// Section module: modules/admin/users
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.adminUsers = function adminUsers(d) {
      const box = document.getElementById("ab");
      const roleName = { admin: "Master admin", supervisor: "Supervisor", member: "Member" };
      box.innerHTML = `
        <h2>Employee stage assignments</h2><p class="muted">Select a stage for any employee and save. Changes apply to subsequent scans.</p>
        <div class="list">${d.users.map((u) => `<div style="${u.active ? "" : "opacity:.5"}">
            <div class="grow"><b>${ctx.esc(u.name)}</b><div class="muted">${ctx.esc(ctx.stageDisplay(u.stage_name))} · ${ctx.esc(roleName[u.role])} · ${ctx.esc(u.phone)}${u.active ? "" : " · Inactive"}</div></div>
            <div class="pc-assign"><select aria-label="Stage for ${ctx.esc(u.name)}" data-assign="${u.id}"><option value="">Unassigned</option>${d.stages.filter(t=>t.active).map(t=>`<option value="${t.id}" ${t.id===u.stage_id?"selected":""}>${ctx.esc(ctx.stageDisplay(t.name))}</option>`).join("")}</select><button data-save-assign="${u.id}">Save stage</button><button class="link" data-edit="${u.id}">Edit</button></div></div>`).join("")}</div>
        <form id="uf" class="card" style="margin-top:14px">
          <b id="ufTitle">New employee</b>
          <input type="hidden" id="uid">
          <label for="uname">Name</label><input id="uname" required>
          <label for="uphone">Mobile number (login)</label><input id="uphone" inputmode="numeric" required>
          <label for="upin">PIN <span id="pinHint">(4-6 digit)</span></label><input id="upin" type="password" inputmode="numeric">
          <label for="urole">Role</label>
          <select id="urole"><option value="member">Member – scan</option><option value="supervisor">Supervisor – scan + dashboard</option><option value="admin">Administrator – full access</option></select>
          <label for="ustage">Stage</label>
          <select id="ustage"><option value="">Unassigned</option>${d.stages.filter((s) => s.active).map((s) => `<option value="${s.id}">${ctx.esc(ctx.stageDisplay(s.name))}</option>`).join("")}</select>
          <label class="row" style="color:var(--ink)"><input id="uactive" type="checkbox" checked style="width:20px;min-height:20px"> Active (inactive users cannot sign in)</label>
          <div class="grid2" style="margin-top:10px"><button type="button" id="ureset">Clear</button><button class="primary">Save</button></div>
        </form>`;
      box.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => {
        const u = d.users.find((x) => x.id === Number(b.dataset.edit));
        document.getElementById("ufTitle").textContent = "Edit: " + u.name;
        document.getElementById("uid").value = u.id; document.getElementById("uname").value = u.name;
        document.getElementById("uphone").value = u.phone; document.getElementById("upin").value = "";
        document.getElementById("pinHint").textContent = "(leave blank to keep existing PIN)";
        document.getElementById("urole").value = u.role; document.getElementById("ustage").value = u.stage_id || "";
        document.getElementById("uactive").checked = u.active;
        document.getElementById("uf").scrollIntoView({ behavior: "smooth" });
      });
      box.querySelectorAll("[data-save-assign]").forEach(b=>b.onclick=async()=>{const u=d.users.find(x=>String(x.id)===b.dataset.saveAssign);const value=box.querySelector(`[data-assign="${u.id}"]`).value;b.disabled=true;try{await ctx.rpc("save_user",{p_token:ctx.T(),p_id:u.id,p_name:u.name,p_phone:u.phone,p_pin:null,p_role:u.role,p_stage_id:value?Number(value):null,p_active:u.active});ctx.toast("Stage assignment saved");ctx.viewAdmin();}catch(e){ctx.toast(e.message);b.disabled=false;}});
      document.getElementById("ureset").onclick = () => ctx.viewAdmin();
      document.getElementById("uf").onsubmit = async (ev) => {
        ev.preventDefault();
        const id = ctx.val("uid"), stage = ctx.val("ustage");
        try {
          await ctx.rpc("save_user", { p_token: ctx.T(), p_id: id ? Number(id) : null, p_name: ctx.val("uname"), p_phone: ctx.val("uphone"),
            p_pin: ctx.val("upin") || null, p_role: ctx.val("urole"), p_stage_id: stage ? Number(stage) : null,
            p_active: document.getElementById("uactive").checked });
          ctx.toast("Employee saved");
          if (id && Number(id) === ctx.session.user.id) { ctx.session.user = await ctx.rpc("me", { p_token: ctx.T() }); ctx.setSession(ctx.session); }
          ctx.viewAdmin();
        } catch (e) { ctx.toast(e.message); }
      };
    };
}
