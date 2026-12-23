# Private Cloudflare setup for 10secondCRM

The project includes a Worker alongside the V4 local server. Deploy only after owner approval.
The Worker accepts only the email in the runtime secret KITCHEN_OWNER, verified through Cloudflare Access. Without authenticated identity or the secret it returns 403, including for frontend files. Admin routes, employee access and live courier calls are disabled. No cron jobs, deployments or remote migrations run from npm install or tests.

## Before release

1. Confirm that the D1 database named 10secondcrm-db exists and its database ID matches the DB binding in wrangler.jsonc. The ID is a UUID, not an API token. Keep the configuration valid JSON.
2. Use Node 24. Run `npm ci`, `npm test`, `npm run build:cloudflare` and then `npm run test:cloudflare`. The build embeds the frontend into the Worker so Cloudflare Access identity reaches the owner check. Keep Static Assets disabled. Deploy from the root with `npx wrangler deploy` using the tracked wrangler.jsonc. No private.json override is needed. The local launcher uses dist and remains independent.
3. Keep preview builds off. Review external build triggers before merging into main. The repository has no deployment workflow.

## Updating an existing deployment

If D1 is already initialized, this Access fix needs no migrations. Keep the existing KITCHEN_OWNER runtime secret and the owner-only Access policy on all traffic. After building and testing, use the standard deploy command. If 403 persists, check the Worker Access policy, login email and runtime secret. Do not bypass Access.

## Only when ready to deploy

- Back up the intended D1 database first. Use an empty D1 database for the first install. After confirming the correct Cloudflare account, run `npx wrangler d1 migrations list DB --remote` and `npx wrangler d1 migrations apply DB --remote` from the repository root. If tables already exist without equivalent migration history, stop and reconcile the schema first.
- Connect the private GitHub repository to Workers Builds. Select Worker 10secondcrm, root directory, production branch main, Node 24, build command `npm run build:cloudflare`, deploy command `npx wrangler deploy`. Do not select Pages or publish dist separately.
- Protect the Worker with Cloudflare Access for both production and previews. Allow only the owner email. Do not configure bypass policies. Use the Worker Access tab, then refine the policy under Zero Trust. The workers.dev hostname is enabled, with no custom domains or changes to the storefront.
- Set KITCHEN_OWNER as a Worker runtime secret, using the same email, never a VITE variable. Do not put credentials in Git. If Access is missing the Worker stays locked.
- Test signed-out access, a different identity and owner access to the app, static files and /api/books?space=work. Verify demo edits survive refreshing and that My records remains separate. Test the backup and restore workflow before transferring actual records.
- D1 starts independently. To migrate, back up local My records as JSON and restore into the empty matching cloud workspace. Restore replaces that workspace. It does not copy the local revision archive. Keep the original SQLite backup private.

Cloudflare references
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- https://developers.cloudflare.com/d1/wrangler-commands/
