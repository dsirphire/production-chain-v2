// Section module: core/session
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.session = ctx.store.get("session");

  ctx.T = () => ctx.session && ctx.session.token;

  ctx.setSession = function setSession(s) { ctx.session = s; ctx.store.set("session", s); };

  ctx.doLogout = function doLogout(silent) {
      if (ctx.session && !silent) ctx.rpc("logout", { p_token: ctx.T() }).catch(() => {});
      ctx.session = null; ctx.store.del("session"); ctx.stopCam();
      ctx.lastResult = null; ctx.batchList = []; ctx.store.del("batchList"); ctx.batchSession = null; ctx.batchData = null; ctx.store.del("batchSession"); ctx.mode = "single";
      location.hash = "#login"; ctx.render();
    };
}
