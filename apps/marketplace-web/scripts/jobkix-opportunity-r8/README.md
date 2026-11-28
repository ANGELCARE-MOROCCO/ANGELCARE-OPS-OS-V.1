# JOBKIX R8 verification

These scripts execute actual source/components with isolated identities and controlled API replies. They never read production credentials, contact a source/employer, send email or publish a production offer.

Use the existing pinned tooling in `../kidflix-delivery-r2` (`npm ci --ignore-scripts --no-audit --no-fund` there), then set `NODE_PATH` and `JOBKIX_QA_NODE_MODULES` to its absolute `node_modules` path.

```sh
node build-installer.cjs --check
node verify.cjs
node verify-sql.cjs
# Set JOBKIX_QA_CHROME to a local Chrome/Chromium executable.
node verify-browser.cjs
```

`preview.cjs` serves loopback port 4090 only. `verify-browser.cjs` owns and stops that process and browser, has bounded startup/action waits, and writes ignored screenshots/results under `evidence/`. Requests to `/api/jobkix/` use explicit fixtures; public JOBKIX assets are read locally. Other page requests do not become production commands. The source dossier fixture deliberately exercises stale versions and a lost response after commit.

`build-installer.cjs` generates `../../docs/jobkix/INSTALL_JOBKIX_OPPORTUNITY_R8.sql` from canonical migrations 034–036 with source hashes and one outer transaction. `--check` requires exact parity. It does not execute SQL.

Read `../../docs/jobkix/OPPORTUNITY_R8_RELEASE.md` for scope, preservation, installation and production acceptance.
