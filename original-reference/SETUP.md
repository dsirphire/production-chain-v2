# Production Chain — upgrade preview
1. Create a separate Supabase project. Do not use the existing production credentials for testing.
2. Run supabase.sql, then batch-reset.sql, then production-upgrade.sql in SQL Editor in that order. Do not rerun base SQL on a live database.
3. Set project URL and publishable key in config.js (never service-role key).
4. Create GitHub repository production-chain and upload extracted files including .github/workflows/deploy.yml. Enable Settings > Pages > GitHub Actions. First run setup_admin on the site promptly; keep test site access restricted until configured.
5. Suggested hostname production.chain.sirphire.com or production.sirphire.com, subject to DNS ownership. production.chain itself requires ownership of that exact public domain and valid TLD. Configure DNS and Pages custom domain separately.
6. Import CSV with order ID, AWB and product name/model details. Model text is not inferred from barcode. Dates in Chain are order creation/import date or batch creation date, not customer purchase date. Employees see own held orders and orders at the previous stage waiting for their stage.
7. Admin > Reset exports operational JSON and can permanently reset or finish batches. Export is not an automated restore; use Supabase database backups for restoration. Stop scanning before reset. Admin can delete individual visible remarks; deletion audit records actor and message ID.
8. JavaScript syntax checked only; SQL and live workflows require staging tests. Original source lacks admin_move and set_priority RPCs; those legacy actions need their live definitions before use on a fresh database. No offline scanning or API integration in this build.
