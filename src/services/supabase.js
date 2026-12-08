// Section module: services/supabase
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.englishError = function englishError(message){return String(message||"").replace("Admin se stage assign karwao","Ask your administrator to assign a stage").replace("Order admin ke batch me nahi hai","Order is not in an admin batch").replace("Unknown order: admin batch me add kare","Unknown order: ask the admin to add it to a batch").replace("Is stage par pehle scan ho chuka hai","Already scanned at this stage").replace("Wrong stage: just now ","Wrong stage: current stage is ").replace("Wrong stage: abhi ","Wrong stage: current stage is ").replace("Previous stage ka scan zaroori hai.","The previous stage must be scanned first.").replace("Admin override alag hai.","Admin override is separate.").replace("Order next stage par ja chuka hai","Order has moved to the next stage");};

  ctx.rpc = async function rpc(fn, args) {
      if (!ctx.CFG.SUPABASE_URL || ctx.CFG.SUPABASE_URL.includes("YOUR-PROJECT")) {
        throw new Error("Configure the Supabase URL and key in config.js");
      }
      const headers = { "Content-Type": "application/json", apikey: ctx.CFG.SUPABASE_ANON_KEY };
      if (/^eyJ/.test(ctx.CFG.SUPABASE_ANON_KEY)) headers.Authorization = "Bearer " + ctx.CFG.SUPABASE_ANON_KEY;
      let res;
      try {
        res = await fetch(ctx.CFG.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/rpc/" + fn, {
          method: "POST", headers, body: JSON.stringify(args || {}),
        });
      } catch (e) { throw new Error("Unable to reach the server. Check your connection."); }
      const txt = await res.text();
      let data = null;
      try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
      if (!res.ok) {
        const msg = (data && data.message) || "Request failed (" + res.status + ")";
        if (msg.indexOf("LOGIN_REQUIRED") >= 0) { ctx.doLogout(true); throw new Error("Please sign in again"); }
        throw new Error(ctx.englishError(msg));
      }
      if(data && typeof data === "object" && typeof data.message === "string") data.message=ctx.englishError(data.message);
      return data;
    };
}
