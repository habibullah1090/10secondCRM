# 10secondCRM · 10Sec Kitchen V4

Download the private repository to Windows, test it locally and deploy the owner-only CRM to Cloudflare Workers.

**New to Cloudflare?** [Start here with a new account](#first-install-on-a-new-cloudflare-account). Skip the existing Worker commands below.

**Already using the original Worker?** [Connect GitHub for automatic deployments](#automatically-deploy-main-from-github) or use the manual PowerShell option below.

## Automatically deploy main from GitHub

**For the existing 10Sec Kitchen Worker.** Set this up once in your browser. Afterward, a push or merged pull request to `main` starts a Cloudflare build. A successful build deploys to [your current CRM address](https://10secondcrm.10seckitchen.workers.dev/). Your PC can be off. You can skip the manual PowerShell updater for routine releases.

GitHub holds the code. Your business records live in a separate Cloudflare D1 database. The settings below reuse that database and run tests on temporary data. They do not automatically back up D1 or apply database changes. Future application code can still change records, so restrict who can push or merge to `main` and review changes before merging.

### 1. Back up and check the existing CRM

1. Sign in to the CRM as owner. Select **My records → Workspace → Backup & history → Download JSON backup**. Save it privately outside GitHub. Note a few existing order numbers and stock quantities so you can check them later. This backup covers that workspace. Keep a separate full D1 backup for database changes.
2. Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com/) and choose the account that owns the CRM. Open **Workers & Pages → 10secondcrm**. Record the current active version under **Deployments** in case you need to roll back.
3. Open **Bindings** and confirm `DB` points to `10secondcrm-db`. Open **D1 SQL Database → 10secondcrm-db** and compare its database ID with [wrangler.jsonc on main](https://github.com/habibullah1090/10secondCRM/blob/main/wrangler.jsonc). Both must read `43cf7652-5cae-4530-bc7d-dbf4a9277d5b`. If anything differs, stop. This guide targets the original account.
4. On the Worker, check **Access → All traffic** protects the CRM and only the owner email is allowed. Under **Settings → Variables and Secrets**, check the runtime secret `KITCHEN_OWNER` exists. Leave its value unchanged.
5. Confirm the existing database is up to date. In **D1 SQL Database → 10secondcrm-db → Console**, paste this read-only query and select **Execute** or **Run**.

```sql
SELECT name FROM d1_migrations ORDER BY name;
```

Expect `0000_books.sql`, `0001_history.sql` and `0002_operations.sql`. If the table is missing or the list differs, pause and review the database history. Keep the existing tables and records intact.

### 2. Connect the existing Worker to the private repository

1. Open [GitHub main](https://github.com/habibullah1090/10secondCRM/tree/main) in another tab. Sign in and confirm you can see the private repository.
2. Return to **Cloudflare → Workers & Pages → 10secondcrm → Settings → Builds**. Some dashboards label this **Build**. Use the existing Worker. Skip **Create application** and **Pages**.
3. Select **Connect** and choose **GitHub**. If the correct repository is already connected, go directly to step 3 below to check its settings.
4. On GitHub, choose **habibullah1090**. If prompted to install or configure the Cloudflare GitHub app, choose **Only select repositories**, select **10secondCRM**, then **Install & Authorize** or **Save**. Keep the repository private.
5. Back in Cloudflare, choose **habibullah1090/10secondCRM**. If it is missing, check **GitHub → Settings → Applications → Installed GitHub Apps → Cloudflare → Configure** and grant access to this repository. Refresh the Cloudflare tab.

### 3. Enter the build settings

Treat the final **Connect** or **Save and deploy** button as a possible live deployment. Check the fields first. If branch controls appear only after connecting, set them immediately afterward under **Settings → Build → Branch control**.

| Field | Enter or select |
| --- | --- |
| Worker | `10secondcrm` |
| Production branch | `main` |
| Automatic production builds | Enabled |
| Preview builds / non-production branches | Disabled |
| Root directory | Leave at the repository root, usually blank or `/` |
| Build watch paths | Keep the default covering all files, with no exclusions |
| Dependency installation | Keep automatic installation enabled |
| Build command | Copy the entire single line below |
| Deploy command | `npx wrangler deploy --keep-vars` |
| Build API token | Use Cloudflare's automatically generated token |
| Build variables | Set `NODE_VERSION` to `24` under **Build variables and secrets** |

**Build command** — Paste this into Cloudflare's build field. It runs on Cloudflare's Linux build machine.

```sh
sha256sum wrangler.jsonc drizzle/*.sql | sha256sum | grep -q '^126841d1b9c26c3b8fd568ab68a4ad53a0cb708d586bc7b623ceaa0afcc396a5 ' && npm test && npm run build:cloudflare && npm run test:cloudflare
```

The long value checks the exact contents and filenames of the current Worker configuration and SQL migrations. If they change, the build stops before the tests. Otherwise, Cloudflare runs the CRM tests, builds the embedded frontend and tests the Worker with a temporary database. Only a successful build proceeds to the deploy command.

Leave `KITCHEN_OWNER` in the Worker's runtime secrets. Keep credentials out of the build command and GitHub. Leave Static Assets and preview URLs disabled. Do not add database creation, migration, reset or import commands to this automatic deployment.

### 4. Save and verify the first deployment

1. Save the connection. Open the Worker's **Builds** or **Deployments** page. If a build starts, open its log and wait for success.
2. To test the GitHub trigger, open [README.md on GitHub](https://github.com/habibullah1090/10secondCRM/blob/main/README.md), click the pencil, make a small wording improvement and choose **Commit changes**. Use an ordinary message such as `Clarify setup instructions`. Commit to `main` if permitted, or create a pull request and merge it after review. This test triggers a live release.
3. In Cloudflare, compare the build's short commit ID with the latest commit on GitHub. Confirm the new version is the **Active Deployment**. A build log alone does not confirm that traffic switched.
4. Open the existing CRM URL in a private window. Confirm a signed-out visitor cannot see records. Sign in as owner, open **My records** and compare the orders and stock from step 1. Make a test edit in **Demo** and refresh.

### 5. If something goes wrong

- **No build starts** — Check the connected repository, `main` branch, GitHub app permissions and watch paths. Check for a build-skip instruction in the commit message.
- **Build stops before npm tests** — Check the log and review changes to `wrangler.jsonc` and `drizzle/*.sql`. Even formatting changes affect the check. For intentional schema changes, back up D1, test the migration on a separate copy and arrange a reviewed release. After verifying the correct database and schema, a maintainer can calculate the new value from a clean Linux checkout with `sha256sum wrangler.jsonc drizzle/*.sql | sha256sum`. Update the build field only after review.
- **Records look missing** — Pause edits. Check **My records** versus **Demo**, the account, URL and D1 binding before restoring anything. A restore can overwrite current data.
- **A release breaks the CRM** — Under **Settings → Builds**, disconnect the repository to stop future automatic releases. Check for running builds. Under **Deployments**, select the previous compatible version and choose **Rollback** if available. A Worker rollback changes code only. It does not undo D1 writes. Fix or revert the faulty commit on GitHub before reconnecting.

[Connect an existing Worker](https://developers.cloudflare.com/workers/ci-cd/builds/#connect-an-existing-worker) · [Build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Branch controls](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)

## Update the existing Worker in one PowerShell block

Use this for [10secondcrm.10seckitchen.workers.dev](https://10secondcrm.10seckitchen.workers.dev/) once D1 and Cloudflare Access are set up. For a first installation, use the new account guide linked above.

Install [Git for Windows](https://git-scm.com/download/win) and [Node.js 24](https://nodejs.org/en/download). Close the local CRM to free port 8787. Choose a quiet time and pause edits until you finish. **D1 can briefly stop serving requests during the SQL export.** Keep the backup private because it contains business and customer data.

Open PowerShell, paste the entire block and follow the prompts. Sign in to GitHub if asked. Check the Cloudflare account and confirm **Workers & Pages → 10secondcrm → Access → All traffic** allows only the owner before typing `DEPLOY`. Approve Wrangler's export prompt to continue.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    function Invoke-CrmStep {
        param([string]$Program)
        & $Program @args
        if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE). Stopping." }
    }

    $repo = 'https://github.com/habibullah1090/10secondCRM.git'
    $id = '43cf7652-5cae-4530-bc7d-dbf4a9277d5b'
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    $source = Join-Path $env:TEMP "10secondCRM-$stamp"
    $backups = Join-Path $HOME '10secondCRM-Backups'
    $sql = Join-Path $backups "10secondcrm-db-$stamp.sql"

    if ((Invoke-CrmStep node --version) -notmatch '^v24\.') { throw 'Install Node.js 24 first.' }
    Invoke-CrmStep git clone --depth 1 --branch main --single-branch $repo $source
    Push-Location -LiteralPath $source
    try {
        Invoke-CrmStep git log -1 --oneline
        $cfg = Get-Content -Raw .\wrangler.jsonc | ConvertFrom-Json
        $db = $cfg.d1_databases[0]
        if ($cfg.name -ne '10secondcrm' -or $cfg.main -ne 'cloudflare.mjs' -or
            $cfg.d1_databases.Count -ne 1 -or $db.binding -ne 'DB' -or
            $db.database_name -ne '10secondcrm-db' -or $db.database_id -ne $id -or
            $cfg.routes -or $cfg.route -or $cfg.preview_urls -ne $false) {
            throw 'Unexpected Worker or database configuration. Review wrangler.jsonc.'
        }

        Invoke-CrmStep npm.cmd ci
        Invoke-CrmStep npm.cmd test
        Invoke-CrmStep npm.cmd run build:cloudflare
        Invoke-CrmStep npm.cmd run test:cloudflare

        $wrangler = Join-Path $source 'node_modules\.bin\wrangler.cmd'
        & $wrangler whoami --json | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Invoke-CrmStep $wrangler login
        }
        Invoke-CrmStep $wrangler whoami
        $info = (Invoke-CrmStep $wrangler d1 info DB --json | Out-String) | ConvertFrom-Json
        if ($info.uuid -ne $id -or $info.name -ne '10secondcrm-db') {
            throw 'Remote D1 does not match the existing CRM database.'
        }
        $secrets = (Invoke-CrmStep $wrangler secret list --format json | Out-String) | ConvertFrom-Json
        if ($secrets.name -notcontains 'KITCHEN_OWNER') { throw 'Owner secret missing. Check the Worker.' }
        Write-Host "Target: 10secondcrm / $($info.name) / $id"
        if ((Read-Host 'Correct account and owner-only Access on all traffic? Type DEPLOY to back up and publish') -cne 'DEPLOY') {
            throw 'Cancelled before backup and deployment.'
        }

        New-Item -ItemType Directory -Path $backups -Force | Out-Null
        if (Test-Path -LiteralPath $sql) { throw 'Backup file already exists.' }
        Invoke-CrmStep $wrangler d1 export DB --remote --output $sql
        if (!(Test-Path -LiteralPath $sql -PathType Leaf) -or (Get-Item -LiteralPath $sql).Length -eq 0) {
            throw 'Missing or empty D1 backup. Deployment stopped.'
        }
        Write-Host "Private SQL backup: $sql"
        $status = Invoke-CrmStep $wrangler d1 migrations list DB --remote | Out-String
        Write-Host $status
        if ($status -notmatch 'No migrations to apply!') {
            throw 'Cannot confirm the schema is current. Review migrations before deploying.'
        }

        Invoke-CrmStep $wrangler deploy --keep-vars
        Write-Host 'Check owner sign-in and existing records at https://10secondcrm.10seckitchen.workers.dev/'
    } finally {
        Pop-Location
    }
}
```

The block downloads a fresh copy of `main` under Windows Temp. It leaves your working folder and local SQLite database alone. It saves a timestamped SQL export in `$HOME\10secondCRM-Backups`, checks that the file is nonempty and deploys without applying migrations, importing records or resetting secrets. A file size check does not verify that a restore will succeed.

If Wrangler reports that you are signed out, run `npx.cmd wrangler@4.92.0 login` and repeat the block. If the migration check stops, review the pending changes before proceeding. After a successful deployment, skip to **Verify access and data** below.

## 1. Download the code

Install [Git for Windows](https://git-scm.com/download/win) and [Node.js 24](https://nodejs.org/en/download). Open a new PowerShell window. Sign in to GitHub with an account that can read this private repo if prompted.

Paste this block to clone `main` into `$HOME\10secondCRM` or update an existing HTTPS clone there. It stops if the folder contains local changes, uses another remote or is on another branch.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $repo = 'https://github.com/habibullah1090/10secondCRM.git'
    $folder = Join-Path $HOME '10secondCRM'
    if (-not (Test-Path -LiteralPath $folder)) {
        git clone --branch main --single-branch $repo $folder
        if ($LASTEXITCODE -ne 0) { throw 'Clone failed. Check GitHub access.' }
    }
    Set-Location -LiteralPath $folder
    if (-not (Test-Path -LiteralPath '.git')) { throw 'Use a separate folder for the Git clone.' }
    if ((git remote get-url origin) -ne $repo) { throw 'Check the origin URL.' }
    if ((git branch --show-current) -ne 'main') { throw 'Switch to main first.' }
    $changes = git status --porcelain
    if ($LASTEXITCODE -ne 0 -or $changes) { throw 'Check git status and save local changes first.' }
    git pull --ff-only origin main
    if ($LASTEXITCODE -ne 0) { throw 'Update failed. Check git status.' }
    if ((git rev-parse HEAD) -ne (git rev-parse origin/main)) { throw 'Local commits differ from GitHub main.' }
    git log -1 --oneline
}
```

**ZIP option** — Open [GitHub main](https://github.com/habibullah1090/10secondCRM/tree/main), choose **Code → Download ZIP**, then **Extract All** into a new private folder. Open the extracted folder containing both `package.json` and `wrangler.jsonc`. Type `powershell` in the File Explorer address bar and press Enter. Download a fresh ZIP for each update. Keep any older folder containing local data.

## 2. Install, build and test

Stay in the project folder for all remaining commands. Close any running local CRM with **Ctrl+C** so port 8787 is free. Stop on any error.

```powershell
& {
    node --version
    if ($LASTEXITCODE -ne 0 -or (node -p "process.versions.node.split('.')[0]") -ne '24') { throw 'Install Node.js 24.' }
    npm.cmd ci
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
    npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw 'Local tests failed.' }
    npm.cmd run build:cloudflare
    if ($LASTEXITCODE -ne 0) { throw 'Cloudflare build failed.' }
    npm.cmd run test:cloudflare
    if ($LASTEXITCODE -ne 0) { throw 'Worker tests failed.' }
}
```

**Optional local run** — Run `npm.cmd run build` followed by `npm.cmd start`. Open [http://127.0.0.1:8787](http://127.0.0.1:8787). Press **Ctrl+C** to stop. Keep this local server on your PC. It uses SQLite in `data/kitchen.sqlite` and has no Cloudflare login.

## 3. Check the Cloudflare account and database

GitHub and Cloudflare use separate logins. If Wrangler is signed out, run `npx.cmd wrangler login` and approve the browser prompt. Then run these read-only checks.

```powershell
npx.cmd wrangler whoami
npx.cmd wrangler d1 info 10secondcrm-db
Get-Content .\wrangler.jsonc
npx.cmd wrangler d1 migrations list DB --remote
```

Verify the account, Worker `10secondcrm` and D1 database ID against the `DB` binding in [wrangler.jsonc](./wrangler.jsonc). If anything differs or a check fails, stop before deploying. If setting up an empty account, see first install below.

## 4. Update the existing private Worker

Confirm **Access → All traffic** is enabled for the Worker and only the owner email is allowed. Check that `KITCHEN_OWNER` appears in `npx.cmd wrangler secret list`. Keep its existing value.

If all tests passed and there are no pending migrations, run this command to publish the update.

```powershell
npx.cmd wrangler deploy
```

The Access fix needs no database changes. If a future version lists pending migrations, back up D1 and review the pending SQL in [drizzle](./drizzle) before applying it. Stop if existing tables lack matching migration history.

## First install on a new Cloudflare account

This walkthrough is for a Windows 11 user starting from zero. You will download the code from GitHub and upload it to Cloudflare using PowerShell. Once deployed, Cloudflare runs the CRM even when your PC is off.

**Use this only for a new, empty installation.** The existing 10Sec Kitchen account already has a database. Its records, settings and backups stay there. This guide creates a separate CRM with a different URL and no existing business records. Keep the old account intact.

### A. Create and secure your account

1. Open [Cloudflare sign-up](https://dash.cloudflare.com/sign-up) in Edge or Chrome. Use an email inbox you control, choose a unique password and select **Create Account**.
2. Open the verification email and click the verification link. Check Spam if necessary. Return to the [Cloudflare dashboard](https://dash.cloudflare.com/) and sign in.
3. Open your profile menu → **My Profile → Authentication**. Enable two-factor authentication, follow the prompts and store the recovery codes somewhere private.
4. Use the same email for the CRM owner throughout this guide. Keep your password, login codes and recovery codes private.
5. You can skip prompts to add a website. Leave your domain, nameservers, DNS and storefront alone. This setup uses a Cloudflare-provided address.
6. In the dashboard, open **Workers & Pages**. Use the dashboard search if the menu is collapsed. Look for **Your subdomain**. Keep the assigned name or, if prompted, choose an available name using lowercase letters, digits and hyphens. Save it. This name becomes the middle part of `https://10secondcrm.YOUR-SUBDOMAIN.workers.dev/`. Use the actual link printed later.

### B. Set up private sign-in

1. In the same dashboard, open **Zero Trust**. If prompted, choose a unique team name, for example your business name followed by a few digits. This is a separate name for sign-in.
2. Choose **Zero Trust Free** for this owner-only setup. Review the price before confirming. Cloudflare may require payment details even for the free plan. Enter them only on Cloudflare's own billing page. Stop if you see an unexpected charge.
3. Under **Zero Trust → Integrations → Identity providers**, look for **One-time PIN**. If missing, choose **Add new identity provider → One-time PIN** and finish saving it. This lets you receive a login code by email.
4. Keep this browser tab open. You will attach the sign-in rule to the CRM after uploading the Worker. The **Worker** runs the app, **D1** stores records and **Access** controls who may sign in.

### C. Install the tools and download the code

1. Install [Node.js 24 for Windows](https://nodejs.org/en/download). Select version **24**, Windows and the installer (`.msi`). Use the default installation options, including npm.
2. Sign into [GitHub](https://github.com/login) with an account that has permission to read [10secondCRM](https://github.com/habibullah1090/10secondCRM/tree/main). A 404 here usually means you need the correct login or a repository invitation. The repository can stay private.
3. Check the branch selector says **main**. Click the green **Code** button → **Download ZIP**. You do not need Git for this method.
4. Open **Downloads**. Right-click the ZIP → **Extract All**. Choose a new private folder and select **Extract**. Open the inner folder until you see `package.json`, `wrangler.jsonc` and `cloudflare.mjs` together.
5. Click the File Explorer address bar above the files, type `powershell` and press **Enter**. A terminal opens in that folder. No administrator access is needed.
6. Use the copy button on each command block below. Paste with **Ctrl+V**, press **Enter** and wait for the prompt beginning with `PS` to return. Run the blocks in order in the same window. **Stop on errors.** If you close PowerShell, repeat step 5 in the extracted folder.

```powershell
node --version
npm.cmd --version
Test-Path .\wrangler.jsonc
```

Expect `v24.x.x`, an npm version and `True`. If a command is missing, reopen PowerShell after installing Node. If you see `False`, check the folder.

### D. Install the project and connect your PC to Cloudflare

```powershell
npm.cmd ci
```

This downloads the software the CRM needs, including Cloudflare's upload tool, Wrangler. Wait for installation to finish. Then run the login command.

```powershell
npx.cmd wrangler login
```

A browser tab opens. Check you are signed into the new Cloudflare account and select **Allow**. Return to PowerShell.

```powershell
npx.cmd wrangler whoami
```

Confirm the email and account name match the intended dashboard. If multiple accounts appear, select the intended one when prompted. If unsure, stop before creating anything. The account ID shown here is different from the database ID you need next.

### E. Create the empty database and connect it

In **Workers & Pages**, check there is no existing Worker named `10secondcrm`. Under **D1 SQL Database**, check there is no `10secondcrm-db`. If either exists, stop and identify it before continuing. Never delete a database to make the name available.

```powershell
npx.cmd wrangler d1 create 10secondcrm-db --no-update-config
```

Copy the new **database_id** from the result, without quotation marks. If asked to add a binding automatically, choose **No**. The project already has a slot named `DB`. The next block changes that slot in your extracted copy only.

Paste the whole block, press Enter, then paste the new database ID when asked. It should look like five groups of letters and numbers separated by hyphens.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $newId = (Read-Host 'Paste your NEW D1 database ID').Trim()
    if ($newId -notmatch '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' -or
        $newId -eq '43cf7652-5cae-4530-bc7d-dbf4a9277d5b') {
        throw 'Use the new database ID from the create command.'
    }
    $file = (Resolve-Path .\wrangler.jsonc).Path
    $config = Get-Content -Raw $file | ConvertFrom-Json
    if ($config.d1_databases.Count -ne 1 -or $config.d1_databases[0].binding -ne 'DB') {
        throw 'Unexpected configuration. Check the extracted files.'
    }
    $config.d1_databases[0].database_id = $newId
    [IO.File]::WriteAllText($file, ($config | ConvertTo-Json -Depth 20))
    npx.cmd wrangler d1 info DB --json
    if ($LASTEXITCODE -ne 0) { throw 'Database check failed. Stop here.' }
}
```

Check the printed `name` is `10secondcrm-db` and `uuid` matches the new ID exactly. If either differs, stop. Save the new ID and keep this folder for future updates. Do not push this account-specific change back to the shared GitHub branch.

### F. Test the code and prepare the database

Close any local CRM server first. Run this block to check the code and build the upload.

```powershell
& {
    npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw 'Local tests failed.' }
    npm.cmd run build:cloudflare
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    npm.cmd run test:cloudflare
    if ($LASTEXITCODE -ne 0) { throw 'Worker tests failed.' }
}
```

After the tests pass, list the database setup files, called migrations.

```powershell
npx.cmd wrangler d1 migrations list DB --remote
```

For this version expect `0000_books.sql`, `0001_history.sql` and `0002_operations.sql` on a fresh database. Only continue for the new empty database you just verified. The next command creates tables in Cloudflare.

```powershell
npx.cmd wrangler d1 migrations apply DB --remote
```

Confirm the intended database when prompted. After success, check again.

```powershell
npx.cmd wrangler d1 migrations list DB --remote
```

Expect **No migrations to apply!** before continuing.

### G. Upload the CRM

```powershell
npx.cmd wrangler deploy
```

This is the upload step. If asked to register a `workers.dev` subdomain, choose an available name. If warned that you are about to overwrite an existing Worker, cancel and check the account.

Copy the full `https://10secondcrm.…workers.dev` link from PowerShell. The address is reachable, but this version denies access to the CRM until both the owner secret and verified identity are present. **Access required** is expected at this stage. Leave the owner secret unset until the policy is ready.

### H. Restrict the Worker to your email

1. Refresh **Workers & Pages** in Cloudflare. Select **10secondcrm → Access → Protect this Worker behind Access**.
2. Choose **All traffic** so the main address is covered. Under **Authentication policy**, choose **Cloudflare account** as the initial policy for this new account. Select **Apply Access**. Never choose an entire email domain such as `gmail.com`.
3. Go to **Zero Trust → Access controls → Applications**. Find the application just created for this Worker. Open **Edit** or **Configure**, then **Policies**.
4. Add a policy named **CRM owner**. Choose action **Allow**. Under **Include**, select **Emails** and enter your one complete email address. Save the policy and attach it to this application.
5. Remove the initial account-wide policy from this application. Leave only **CRM owner**. Check there are no **Everyone**, domain-wide or **Bypass** rules. Save the application.
6. In the application's **Login methods**, ensure **One-time PIN** is enabled or included among the accepted identity providers. Save changes. Reopen the Worker’s **Access** tab to confirm **All traffic** is protected.
7. Return to the same PowerShell window and run the command below.

```powershell
npx.cmd wrangler secret put KITCHEN_OWNER
```

When prompted, enter the **same full email address** you allowed above, without quotes or spaces. The input may be hidden. Press **Enter** and wait for success. If prompted to create a missing Worker, cancel and check the account. You can confirm the secret name with this command.

```powershell
npx.cmd wrangler secret list
```

Look for `KITCHEN_OWNER`. The email value stays hidden.

### I. Check your new address

1. In Edge or Chrome press **Ctrl+Shift+N**. Paste the address copied in step G. You should see Cloudflare sign-in before any CRM records.
2. Enter the owner email, select **Send login code**, check your inbox and enter the newest code. If missing, check Spam and the exact allowed address in step H.
3. Choose **Demo**, make a small change and refresh. Check the change remains. Switch to **My records** and confirm the new workspace is empty.
4. Close all private windows and try again with a different email you control. It must not open the CRM. If it does, keep real data out and fix step H.
5. Bookmark your new URL. You can now close PowerShell and shut down your PC.

**Future updates on this new account** — The one-block updater above is tied to the original 10Sec Kitchen database. For your separate account, download a fresh ZIP, install dependencies, repeat the ID block in E with your saved ID, then rebuild and test. Skip database creation. Before deploying, back up your own D1 and check for pending migrations. Keep the owner secret and Access policy in place.

[Account setup](https://developers.cloudflare.com/fundamentals/account/create-account/) · [Zero Trust setup](https://developers.cloudflare.com/cloudflare-one/setup/) · [Email PINs](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/) · [Worker protection](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)

## Verify access and data

- Open [10secondCRM](https://10secondcrm.10seckitchen.workers.dev/) in a private window. For a different account, use the URL Wrangler printed. Signed-out visitors should see a login prompt or denial. A different email must be denied.
- Sign in as the owner. Edit a **Demo** record and refresh to check persistence. Confirm **My records** remains separate.
- **Access required / 403** — Check the Worker’s All traffic policy, the signed-in email and the owner secret. If the email was entered incorrectly, repeat the secret command. Keep Access enabled.
- **Missing frontend module** — Run `npm.cmd run build:cloudflare` again before testing or deploying. The build embeds the frontend in the Worker. Leave Static Assets and preview URLs disabled. No `--assets` or custom configuration override is needed.

Local SQLite and cloud D1 do not sync. To transfer records, export **My records → Workspace → Backup & history → Download JSON backup** locally. Restore only into the matching empty cloud workspace. **Restore replaces that workspace's records.** Retain a private copy of the local database and JSON backup.

See [local edition notes](./README.txt), [Cloudflare deployment and GitHub Builds](./CLOUDFLARE.md) and [Cloudflare Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).
