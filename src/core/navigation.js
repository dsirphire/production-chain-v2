// Section module: core/navigation
// Shared application context preserves the existing workflow.
export default function register(ctx) {
  ctx.ICONS = {
      scan: '<path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 12h10"/>',
      dash: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>',
      chain: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M10 6h7v8M6 10v7h8"/>',
      employees: '<circle cx="9" cy="8" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 5a3 3 0 0 1 0 6M22 21v-3a6 6 0 0 0-4-5"/>',
      overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
      analytics: '<path d="M3 3v18h18M6 15l5-5 4 3 6-7"/>',
      admin: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    };

  ctx.tabsFor = function tabsFor(u) {
      const t = [["scan", "Scan"]];
      if (u.role === "admin" || u.role === "supervisor") t.push(["dash", "Dashboard"]);
      t.push(["search", "Search"], ["chain", "Chain"], ["employees", "Employees"]);
      t.push(["overview", "Overview"]);
      if (u.role === "admin") t.push(["analytics", "Analytics"], ["admin", "Admin"]);
      return t;
    };

  ctx.renderNav = function renderNav(view) {
      if (!ctx.session) { ctx.$nav.hidden = true; return; }
      ctx.$nav.hidden = false;
      ctx.$nav.innerHTML = ctx.tabsFor(ctx.session.user).map(([k, l]) =>
        `<a href="#${k}" class="${k === view ? "on" : ""}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${ctx.ICONS[k] || '<path d="M4 6h16M4 12h16M4 18h16"/>'}</svg>${l}</a>`
      ).join("");
    };
}
