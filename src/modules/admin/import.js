// Section module: modules/admin/import
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.parseCsv = function parseCsv(text) {
      const rows = []; let row = [], cell = "", q = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (q) {
          if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
          else if (ch === '"') q = false; else cell += ch;
        } else if (ch === '"') q = true;
        else if (ch === "," || ch === "\t") { row.push(cell); cell = ""; }
        else if (ch === "\n" || ch === "\r") {
          if (ch === "\r" && text[i + 1] === "\n") i++;
          row.push(cell); cell = ""; if (row.some((c) => c.trim())) rows.push(row); row = [];
        } else cell += ch;
      }
      row.push(cell); if (row.some((c) => c.trim())) rows.push(row);
      return rows;
    };

  ctx.adminImport = function adminImport() {
      const box = document.getElementById("ab");
      box.innerHTML = `
        <p class="muted" style="margin-top:12px">Export a CSV from Shiprocket and upload it here, or paste CSV text.
        Import creates a batch and automatically completes Order Received. Only batch orders can be scanned.</p>
        <div class="card">
          <label for="batchName">Batch name (optional)</label><input id="batchName" maxlength="100" placeholder="e.g. 07 December – Morning Shift"><label for="file">CSV file</label><input id="file" type="file" accept=".csv,text/csv" style="padding-top:10px">
          <label for="csv">Or paste CSV (order_id, awb, details — one order per row)</label>
          <textarea id="csv" placeholder="SP1001, 1234567890, iPhone 15 Black x2"></textarea>
          <div style="height:10px"></div><button class="primary big" id="imp">Import</button>
          <div id="impr" class="muted" style="margin-top:8px"></div>
        </div>`;
      document.getElementById("file").onchange = (ev) => {
        const f = ev.target.files[0]; if (!f) return;
        const rd = new FileReader(); rd.onload = () => { document.getElementById("csv").value = rd.result; }; rd.readAsText(f);
      };
      document.getElementById("imp").onclick = async () => {
        const rows = ctx.parseCsv(document.getElementById("csv").value);
        if (!rows.length) return ctx.toast("No data found");
        const head = rows[0].map((h) => h.toLowerCase().trim().replace(/[_-]+/g," "));
        const find = (re) => head.findIndex((h) => re.test(h));
        let iNo = find(/order\s*(id|no|number)|channel order/), iAwb = find(/awb/),
            iDet = find(/product\s*name|item|sku|product/);
        let data = rows;
        if (iNo >= 0 || iAwb >= 0) { data = rows.slice(1); } else { iNo = 0; iAwb = 1; iDet = 2; }
        const items = data.map((r) => ({ order_no: (r[iNo] || "").trim(), awb: iAwb >= 0 ? (r[iAwb] || "").trim() : "",
          details: [iDet,...head.map((h,i)=>/^(mobile model|model|brand|design|cover type|sku|quantity|qty|details)$/.test(h)?i:-1)].filter((i,j,a)=>i>=0&&a.indexOf(i)===j).map(i=>(r[i]||"").trim()).filter(Boolean).join(" · ") })).filter((x) => x.order_no || x.awb);
        const out = document.getElementById("impr");
        if (!items.length) return ctx.toast("No valid orders found");
        const btn = document.getElementById("imp");
        btn.disabled = true;
        try {
          out.textContent = `Importing… ${items.length} rows`;
          const r = await ctx.rpc("import_named_batch", { p_token: ctx.T(), p_rows: items, p_label: ctx.val("batchName") });
          out.textContent = `Batch: ${r.code || "No new batch"} · ${r.count} orders received · ${r.new} new · ${r.updated} existing · ${r.skipped} already linked`;
        } catch (e) { out.textContent = e.message; }
        finally { btn.disabled = false; }
      };
    };
}
