# Contributing to InfraBinder

Thank you for helping improve InfraBinder. Before opening a change, read the
[security policy](SECURITY.md) and keep the public demo and the protected Homelab
boundary intact.

## Set up a development environment

Requirements: Node.js 24 LTS and npm.

```bash
npm ci
npm --prefix server ci
npm --prefix server run dev   # gateway on http://localhost:4000
npm run dev                   # web app on http://localhost:5173 (second terminal)
```

Open the web app and choose **Explore the demo**. The gateway uses development
defaults when `server/.env` is absent.

## Propose a change

1. Open an issue describing the user problem and the intended outcome.
2. Keep changes focused. Never commit customer, Homelab or production data,
   credentials, generated evidence, local environment files or editor and AI
   assistant configuration.
3. Add or update tests for changed behaviour.
4. Run the release gate before submitting:

   ```bash
   npm run verify
   npm audit --omit=dev
   npm --prefix server audit --omit=dev
   npm run check:public-release
   ```

5. Submit a pull request against `main` and wait for validation and maintainer
   review.

Security vulnerabilities must be reported privately using the process in
[`SECURITY.md`](SECURITY.md), not through a public issue.

## Product requirements

These requirements are permanent and are enforced by `npm run check:public-release`
and the self-host hardening tests.

- The public **Explore the demo** entrypoint stays enabled in every environment,
  including production. Do not remove, hide or gate it.
- `allowDemoEntra` stays `true` in `server/src/config.ts`, and
  `ALLOW_DEMO_ENTRA` stays `"true"` in `docker-compose.yml` and
  `server/.env.example`.
- Demo sessions are confined to fictitious, client-side demo workspaces. A
  simulated demo identity never receives protected Homelab data.
- Real Microsoft Entra ID authentication and the Homelab allowlist remain
  required for Homelab data. Changes to authentication may improve demo
  isolation, rate limits or data boundaries, but must not weaken these
  server-side entitlement checks.
- Workspace exports stay scoped to the selected workspace unless the user
  explicitly chooses an all-data backup.
- Infrastructure discovery, command execution and credential storage are out of
  scope unless an explicit product decision and security review approve them.

## Licence

InfraBinder is licensed under the [GNU Affero General Public License v3.0](LICENSE).
By submitting a contribution you agree that it is licensed under the same terms.
