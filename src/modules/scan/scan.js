// Section module: modules/scan/scan
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.qr = null;
  ctx.busy = false;
  ctx.lastCode = "";
  ctx.lastAt = 0;

  ctx.mode = "single";

  ctx.batchList = ctx.store.get("batchList") || [];

  ctx.lastResult = null;

  ctx.batchSession = ctx.store.get("batchSession") || null;

  ctx.batchData = null;

  ctx.viewScan = async function viewScan() {
      ctx.stopCam();
      try { ctx.session.user = await ctx.rpc("me", { p_token: ctx.T() }); ctx.setSession(ctx.session); } catch (e) { return ctx.showError(e); }
      const u = ctx.session.user;
      if (u.role !== "admin") ctx.mode = "single";
      ctx.$app.innerHTML = `
        <div class="row between">
          <div><div class="muted">Welcome,</div><h1>${ctx.esc(u.name)}</h1></div>
          <div style="text-align:right">
            ${u.stage_name ? `<span class="chip">Stage ${ctx.esc(u.stage_position)} · ${ctx.esc(ctx.stageDisplay(u.stage_name))}</span>` : `<span class="chip gray">Unassigned</span>`}
            <div><button class="link" id="logout">Logout</button></div>
          </div>
        </div>
        ${u.stage_id ? "" : `<div class="alert amber">No stage assigned. Scanning is unavailable. ${u.role === "admin" ? "Assign your stage in Admin > Users." : "Contact your administrator."}</div>`}
        <div class="seg" style="margin-top:14px">
          <button id="m1" class="${ctx.mode === "single" ? "on" : ""}">Single order</button>
          <button id="m2" ${u.role === "admin" ? "" : "hidden"} class="${ctx.mode === "batch" ? "on" : ""}">Create batch</button>
        </div>
        <p class="muted" style="margin:8px 2px">${ctx.mode === "single"
          ? (ctx.batchSession ? "Batch " + ctx.esc(ctx.batchSession) + " is open. Scan orders in this batch." : "Scan an order barcode or batch slip.")
          : "Scan the tray orders, create the batch and print its slip."}</p>
        ${ctx.mode === "single" ? `<div id="batchBox"></div>` : ""}
        <div id="reader"><div class="cam-off"><button class="primary" id="camBtn">Start camera</button></div></div>
        <form id="mf" class="row" style="margin-top:10px">
          <label for="mcode" style="position:absolute;left:-9999px">Order ID or AWB</label>
          <input id="mcode" placeholder="Enter order ID / AWB" autocomplete="off" class="grow">
          <button class="primary">${ctx.mode === "single" ? "Scan" : "Add"}</button>
        </form>
        <div id="prio"></div>
        <div id="res"></div>
        ${ctx.mode === "batch" ? `<div id="batchBox"></div>` : ""}<div id="myBatches"></div>
        <div id="sum"></div>`;
      document.getElementById("logout").onclick = () => ctx.doLogout();
      document.getElementById("m1").onclick = () => { ctx.mode = "single"; ctx.viewScan(); };
      document.getElementById("m2").onclick = () => { ctx.mode = "batch"; ctx.viewScan(); };
      document.getElementById("camBtn").onclick = ctx.startCam;
      document.getElementById("mf").onsubmit = (ev) => {
        ev.preventDefault();
        const c = ctx.val("mcode"); if (!c) return;
        document.getElementById("mcode").value = "";
        ctx.handleCode(c, true);
      };
      if (ctx.store.get("camOn")) ctx.startCam();
      ctx.renderLastResult(); ctx.renderBatchBox(); ctx.loadSummary(); ctx.loadBatchPicker();
      if (ctx.mode === "single" && ctx.batchSession) ctx.refreshBatch();
      clearInterval(ctx.refreshTimer); ctx.refreshTimer=setInterval(()=>{if(!document.hidden && ctx.$modal.hidden && document.getElementById("sum")){ctx.loadSummary();ctx.loadBatchPicker();if(ctx.batchSession && !document.activeElement?.closest?.("#batchBox"))ctx.refreshBatch();}},15000);
    };

  ctx.startCam = async function startCam() {
      if (!window.Html5Qrcode) return ctx.toast("Scanner unavailable. Check your connection.");
      if (ctx.qr) return;
      const el = document.getElementById("reader"); if (!el) return;
      el.innerHTML = "";
      const F = window.Html5QrcodeSupportedFormats;
      try {
        ctx.qr = new Html5Qrcode("reader", {
          verbose: false,
          formatsToSupport: [F.CODE_128, F.CODE_39, F.CODE_93, F.EAN_13, F.EAN_8, F.UPC_A, F.ITF, F.CODABAR, F.QR_CODE],
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        });
        await ctx.qr.start({ facingMode: "environment" },
          { fps: 15, qrbox: (w, h) => ({ width: Math.floor(w * 0.9), height: Math.floor(Math.min(h * 0.6, 160)) }) },
          (text) => ctx.handleCode(text, false), () => {});
        ctx.store.set("camOn", true);
      } catch (e) {
        ctx.qr = null; ctx.store.set("camOn", false);
        el.innerHTML = `<div class="cam-off" style="flex-direction:column;gap:8px;color:#fff;padding:16px;text-align:center">
          Camera unavailable. Allow browser camera permission and use HTTPS.
          <button class="primary" id="camBtn">Retry</button></div>`;
        document.getElementById("camBtn").onclick = ctx.startCam;
      }
    };

  ctx.stopCam = function stopCam() {
      if (!ctx.qr) return;
      const q = ctx.qr; ctx.qr = null;
      q.stop().then(() => q.clear()).catch(() => {});
    };

  ctx.handleCode = async function handleCode(raw, manual) {
      const code = String(raw).trim().toUpperCase();
      if (!code) return;
      const now = Date.now();
      if (!manual && code === ctx.lastCode && now - ctx.lastAt < 3000) return; // same barcode baar baar na pade
      ctx.lastCode = code; ctx.lastAt = now;
      if (ctx.busy) return;
  
      // --- Create batch mode: label list me jodo (pehle check karo ki is stage pe pehle scan to nahi hua) ---
      if (ctx.mode === "batch") {
        if (code.startsWith("B-")) {
          // Batch slip scan hui: receive mode me chale jao
          ctx.mode = "single"; ctx.batchSession = code; ctx.store.set("batchSession", code); ctx.batchData = null; ctx.scanProgress = null;
          ctx.lastResult = null; ctx.beep("ok"); ctx.viewScan(); return;
        }
        if (ctx.batchList.includes(code)) { ctx.beep("err"); ctx.toast(code + " is already in the list"); return; }
        ctx.busy = true;
        try {
          const c = await ctx.rpc("batch_precheck", { p_token: ctx.T(), p_code: code });
          if (c.status === "blocked") { ctx.beep("err"); ctx.lastResult = { type: "error", code, message: c.message }; ctx.renderLastResult(); return; }
        } catch (e) { ctx.beep("err"); ctx.toast(e.message); return; }
        finally { ctx.busy = false; }
        ctx.lastResult = null; ctx.renderLastResult();
        ctx.batchList.unshift(code); ctx.store.set("batchList", ctx.batchList); ctx.beep("ok");
        ctx.renderBatchBox(); return;
      }
  
      ctx.busy = true;
      try {
        if (code.startsWith("B-")) {
          // Batch slip: batch open, orders apne aap aage nahi jaate
          const r = await ctx.rpc("scan", { p_token: ctx.T(), p_code: code });
          ctx.batchSession = r.code; ctx.store.set("batchSession", ctx.batchSession);
          ctx.batchData = r; ctx.scanProgress = null; ctx.lastResult = null; ctx.beep("ok");
          ctx.renderLastResult(); ctx.renderBatchSession(); ctx.setHint(); ctx.refreshBatch();
          return;
        }
        const r = ctx.batchSession
          ? await ctx.rpc("batch_scan", { p_token: ctx.T(), p_batch_code: ctx.batchSession, p_code: code })
          : await ctx.rpc("scan", { p_token: ctx.T(), p_code: code });
        ctx.lastResult = r;
        ctx.beep(r.status === "ok" ? "ok" : r.status === "warn" ? "warn" : "err");
      } catch (e) {
        ctx.lastResult = { type: "error", message: e.message, code };
        ctx.beep("err");
      } finally { ctx.busy = false; }
      ctx.renderLastResult(); ctx.loadSummary();
      if (ctx.batchSession) ctx.refreshBatch();
    };

  ctx.setHint = function setHint() {
      const p = document.querySelector("#app > p.muted");
      if (p && ctx.mode === "single") p.textContent = ctx.batchSession
        ? "Batch " + ctx.batchSession + " is open. Scan orders in this batch."
        : "Scan an order barcode or batch slip.";
    };

  ctx.lastDigits = function lastDigits(code) {
      const c = String(code || "");
      return `<span class="muted">${ctx.esc(c.slice(0, -4))}</span><span class="last4">${ctx.esc(c.slice(-4))}</span>`;
    };

  ctx.remarksHtml = function remarksHtml(list) {
      if (!list || !list.length) return "";
      return `<div class="remarks">${list.map((r) => `<div>
          <div><b>${ctx.esc(r.person || "")}</b> <span class="muted">${ctx.esc(r.stage || "")} · ${ctx.esc(ctx.fmtTime(r.created_at))}${r.batch ? " · " + ctx.esc(r.batch) : ""}</span></div>
          <div>${ctx.esc(r.text)}</div>${ctx.session.user.role === "admin" && r.id ? `<button class="link danger" data-delete-remark="${Number(r.id)}">Delete message</button>` : ""}</div>`).join("")}</div>`;
    };

  ctx.remarkForm = function remarkForm(code, placeholder) {
      return `<form class="row remark-form" data-code="${ctx.esc(code)}" style="margin-top:8px">
          <label style="position:absolute;left:-9999px" for="rm-${ctx.esc(code)}">Remark</label>
          <input id="rm-${ctx.esc(code)}" class="grow" maxlength="500" placeholder="${ctx.esc(placeholder || "Write a note for the next stage…")}">
          <button class="primary">Send</button></form>`;
    };

  ctx.bindRemarkForms = function bindRemarkForms(root, after) {
      root.querySelectorAll(".remark-form").forEach((f) => f.onsubmit = async (ev) => {
        ev.preventDefault();
        const inp = f.querySelector("input"); const text = inp.value.trim(); if (!text) return;
        try {
          await ctx.rpc("add_remark", { p_token: ctx.T(), p_code: f.dataset.code, p_text: text });
          ctx.toast("Remark sent"); inp.value = "";
          if (after) after(text);
        } catch (e) { ctx.toast(e.message); }
      });
    };

  ctx.renderLastResult = function renderLastResult() {
      const box = document.getElementById("res"); if (!box) return;
      const r = ctx.lastResult;
      if (!r) { box.innerHTML = ""; return; }
      if (r.type === "error") {
        box.innerHTML = `<div class="result err"><div class="t">${ctx.esc(r.code)}</div><div>${ctx.esc(r.message)}</div></div>`;
        return;
      }
      const cls = r.status === "blocked" ? "err" : r.status;
      const title = r.status === "ok" ? "Order scanned successfully" : r.status === "warn" ? "Scanned with warning"
        : r.status === "already" ? "Already scanned" : "Not scanned";
      const moved = r.status === "ok" || r.status === "warn";
      box.innerHTML = `<div class="result ${cls}">
          ${r.priority ? `<div class="prio-banner">PRIORITY${r.priority_note ? " – " + ctx.esc(r.priority_note) : ""} – process first</div>` : ""}
          <div class="row between"><div class="t">${ctx.esc(r.order_no)}</div><span class="muted">${ctx.esc(title)}</span></div>
          ${r.details ? `<div>${ctx.esc(r.details)}</div>` : ""}
          ${r.status !== "ok" ? `<div style="margin-top:4px">${ctx.esc(r.message)}</div>` : ""}
          ${moved ? `<div class="muted" style="margin-top:6px">${r.prev_stage ? `Previous: ${ctx.esc(r.prev_stage)} (${ctx.esc(r.prev_user || "")}) · ${ctx.esc(ctx.fmtTime(r.prev_time))}` : "First scan recorded"}</div>` : ""}
          ${(r.remarks || []).length ? `<div style="margin-top:10px;font-weight:600">Remarks</div>${ctx.remarksHtml(r.remarks)}` : ""}
          ${moved ? `<div class="flags">
            ${["Stock unavailable", "Wrong model", "Printing issue", "Glass unavailable"].map((f) => `<button data-flag="${ctx.esc(f)}">${ctx.esc(f)}</button>`).join("")}
          </div>` : ""}
          ${ctx.remarkForm(r.order_no)}
        </div>
        ${moved ? `<div class="row" style="margin-top:8px"><button id="undo" class="grow">Undo scan</button></div>` : ""}`;
      box.querySelectorAll("[data-flag]").forEach((b) => b.onclick = async () => {
        const reason = b.dataset.flag;
        try { await ctx.rpc("flag_order", { p_token: ctx.T(), p_code: r.order_no, p_reason: reason }); ctx.toast("Issue reported: " + reason); b.disabled = true; }
        catch (e) { ctx.toast(e.message); }
      });
      ctx.bindRemarkForms(box, (text) => {
        r.remarks = [{ text, person: ctx.session.user.name, stage: ctx.session.user.stage_name, created_at: new Date().toISOString() }].concat(r.remarks || []);
        ctx.renderLastResult();
      });
      const u = document.getElementById("undo");
      if (u) u.onclick = async () => {
        try {
          const x = await ctx.rpc("undo_last", { p_token: ctx.T() });
          ctx.toast(x.undone + " scan(s) undone"); ctx.lastResult = null; ctx.renderLastResult(); ctx.loadSummary();
          if (ctx.batchSession) ctx.refreshBatch();
        } catch (e) { ctx.toast(e.message); }
      };
    };
}
