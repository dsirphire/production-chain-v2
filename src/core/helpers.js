// Section module: core/helpers
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  ctx.stageDisplay = x => ({"Stock Nikalna":"Stock Picking","Stock nikalna":"Stock Picking","Models check":"Model Verification","Models Check":"Model Verification","Cover printing":"Cover Printing","Tempered glass":"Tempered Glass","Label printing":"Label Printing"}[x] || x || "Unassigned");

  ctx.store = {
      get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
      del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    };

  ctx.fmtTime = function fmtTime(t) {
      if (!t) return "";
      const d = new Date(t);
      return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    };

  ctx.ago = function ago(t) {
      if (!t) return "";
      const m = Math.floor((Date.now() - new Date(t).getTime()) / 60000);
      if (m < 1) return "just now";
      if (m < 60) return m + " min";
      const h = Math.floor(m / 60);
      if (h < 24) return h + " hours";
      return Math.floor(h / 24) + " days " + (h % 24) + " hours";
    };

  ctx.toastTimer = undefined;

  ctx.toast = function toast(msg) {
      ctx.$toast.textContent = msg; ctx.$toast.hidden = false;
      clearTimeout(ctx.toastTimer); ctx.toastTimer = setTimeout(() => (ctx.$toast.hidden = true), 2600);
    };

  ctx.audioCtx = undefined;

  ctx.beep = function beep(kind) {
      try {
        ctx.audioCtx = ctx.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const tones = kind === "ok" ? [[880, 0.12]] : kind === "warn" ? [[520, 0.12], [520, 0.12]] : [[200, 0.35]];
        let t = ctx.audioCtx.currentTime;
        tones.forEach(([f, d]) => {
          const o = ctx.audioCtx.createOscillator(), g = ctx.audioCtx.createGain();
          o.frequency.value = f; o.connect(g); g.connect(ctx.audioCtx.destination);
          g.gain.setValueAtTime(0.25, t); o.start(t); o.stop(t + d); t += d + 0.08;
        });
        if (navigator.vibrate) navigator.vibrate(kind === "ok" ? 80 : kind === "warn" ? [80, 60, 80] : 300);
      } catch (e) {}
    };
}
