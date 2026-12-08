// Section module: modules/login/login
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.viewSetup = function viewSetup() {
      ctx.$app.innerHTML = `
        <h1 style="margin-top:20px">Initial setup</h1>
        <p class="muted">Create the master administrator account. This is a one-time setup.</p>
        <form id="f" class="card">
          <label for="n">Name</label><input id="n" required>
          <label for="p">Mobile number</label><input id="p" inputmode="numeric" required>
          <label for="pin">PIN (4-6 digit)</label><input id="pin" type="password" inputmode="numeric" required>
          <div style="height:14px"></div><button class="primary big">Create admin account</button>
        </form>`;
      document.getElementById("f").onsubmit = async (ev) => {
        ev.preventDefault();
        try {
          const r = await ctx.rpc("setup_admin", { p_name: ctx.val("n"), p_phone: ctx.val("p"), p_pin: ctx.val("pin") });
          ctx.setSession(r); location.hash = "#admin"; ctx.render();
        } catch (e) { ctx.toast(e.message); }
      };
    };

  ctx.viewLogin = function viewLogin() {
      ctx.$app.innerHTML = `
        <div style="text-align:center;margin:40px 0 20px"><img src="icon.svg" width="64" height="64" alt="">
        <h1 style="margin-top:10px">Production Chain</h1></div>
        <form id="f" class="card">
          <label for="p">Mobile number</label><input id="p" inputmode="numeric" autocomplete="username" required>
          <label for="pin">PIN</label><input id="pin" type="password" inputmode="numeric" autocomplete="current-password" required>
          <div style="height:14px"></div><button class="primary big">Login</button>
        </form>`;
      document.getElementById("f").onsubmit = async (ev) => {
        ev.preventDefault();
        try {
          const r = await ctx.rpc("login", { p_phone: ctx.val("p"), p_pin: ctx.val("pin") });
          ctx.setSession(r); location.hash = "#scan"; ctx.render();
        } catch (e) { ctx.toast(e.message); }
      };
    };

  ctx.val = (id) => document.getElementById(id).value.trim();
}
