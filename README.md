# 10secondCRM · 10Sec Kitchen V4

Download the private repository to Windows, test it locally and deploy the owner-only CRM to Cloudflare Workers.

## Update the existing Worker in one PowerShell block

Use this for [10secondcrm.10seckitchen.workers.dev](https://10secondcrm.10seckitchen.workers.dev/) once D1 and Cloudflare Access are set up. For a first installation, start at step 1 below.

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

## First install only

Skip this section for the existing 10Sec Kitchen deployment.

1. If the intended account has no database, run `npx.cmd wrangler d1 create 10secondcrm-db`. Set the existing `DB` binding's `database_id` to the returned UUID in `wrangler.jsonc`. Keep only one `DB` binding. Repeat steps 2 and 3.
2. For a verified empty database, run `npx.cmd wrangler d1 migrations apply DB --remote`. Check `npx.cmd wrangler d1 migrations list DB --remote` again.
3. Run `npx.cmd wrangler deploy`. The Worker denies requests until the owner secret and authenticated identity are present.
4. In Cloudflare, open **Workers & Pages → 10secondcrm → Access → Protect this Worker behind Access → All traffic**. In **Zero Trust → Access controls → Applications**, open the Worker application. Set the Allow policy to **Include → Emails** with only the owner's exact login email. Remove broader allows and bypass rules. Ensure an email login method is enabled.
5. Run `npx.cmd wrangler secret put KITCHEN_OWNER` and enter that same email at the prompt. Keep credentials and backups out of Git.

## Verify access and data

- Open [10secondCRM](https://10secondcrm.10seckitchen.workers.dev/) in a private window. For a different account, use the URL Wrangler printed. Signed-out visitors should see a login prompt or denial. A different email must be denied.
- Sign in as the owner. Edit a **Demo** record and refresh to check persistence. Confirm **My records** remains separate.
- **Access required / 403** — Check the Worker’s All traffic policy, the signed-in email and the owner secret. If the email was entered incorrectly, repeat the secret command. Keep Access enabled.
- **Missing frontend module** — Run `npm.cmd run build:cloudflare` again before testing or deploying. The build embeds the frontend in the Worker. Leave Static Assets and preview URLs disabled. No `--assets` or custom configuration override is needed.

Local SQLite and cloud D1 do not sync. To transfer records, export **My records → Workspace → Backup & history → Download JSON backup** locally. Restore only into the matching empty cloud workspace. **Restore replaces that workspace's records.** Retain a private copy of the local database and JSON backup.

See [local edition notes](./README.txt), [Cloudflare deployment and GitHub Builds](./CLOUDFLARE.md) and [Cloudflare Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).
