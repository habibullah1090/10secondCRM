10Sec Kitchen | Version 4.0 | Local owner edition
=================================================

WINDOWS 11
Use Node.js 24 LTS from https://nodejs.org/ and extract the ZIP into a NEW private,
writable folder. Keep it outside any public web folder. The interface is prebuilt.
No Cloudflare account, npm install or internet connection is needed to run it.

UPGRADE FROM THE LOCAL V3 EDITION
1. In V3 choose My records > Workspace > Backup & history > Download JSON backup.
   Keep that backup private. Stop V3 with Ctrl+C and keep its entire folder.
2. BEFORE starting V4, double-click Copy-V3-Data.cmd inside the NEW folder.
   Drag the OLD folder that contains Start-CRM.cmd, or its data/kitchen.sqlite
   file, into the prompt and press Enter. Wait for Copy verified.
   This opens the source read-only, verifies it and copies both workspaces and
   history through SQLite backup. It refuses to overwrite an existing database.
   If you already opened V4, extract to a fresh folder and retry.
3. Double-click Start-CRM.cmd. Open http://127.0.0.1:8787 and choose My records.
   Demo data is intentionally separate. Compare orders, stock, supplier dues and
   accounts with V3 before entering new work. Stop with Ctrl+C.
4. If you have only a JSON backup, use the matching workspace in a fresh V4
   installation and Workspace > Backup & history > Restore JSON. JSON replaces
   that workspace only. It does not transfer the original revision archive.
5. Keep V3 unchanged for rollback. It cannot see new V4 entries. Never point V3
   at your V4 database. Back up the V4 data folder while stopped. Keep regular
   JSON exports too. There is no automatic cloud sync.

FRESH START
Skip the copy. Start-CRM.cmd creates a local SQLite database in data/.
PowerShell alternatives from this folder are
  node upgrade.mjs "C:\path\to\your\old\10SecKitchen-Local"
  node local.mjs
Run the upgrade only once, before starting.

OWNER WALKTHROUGH
1. Start in Demo data. Under Inventory > Products, create a separate SKU for
   each variant. Set defaults under Workspace > Preferences.
2. Purchases > Purchase orders > New purchase order. Choose a supplier or
   create one inline. Enter 10 units at 300. Save, reopen that line, receive
   6 with a unique slip number, invoice reference and 120 inbound costs paid.
   Save and open that batch > Pay supplier > 1000. Verify 4 open, 800 due and
   320 landed per unit. For stock already received use Purchases > New batch.
   A multi-item PO has one row per SKU under a shared PO number. Receive and
   pay each line separately. Each delivery slip is unique per supplier and SKU.
3. Quick sale > enter phone > choose a profile or repeat at current prices.
   Review items, discounts and delivery. Pending reserves units, Packed keeps
   them reserved, Shipped removes them from on-hand, Delivered realizes profit.
   Drafts do not post cash. An advance on a non-draft means money received.
4. For a delivered sale totaling 2000 with 500 received, enter verified gross
   collection 1500 and total actual shipping + COD fees 100. Save. In Finance
   > Collections open the order > Record collection. Enter the net bank deposit
   of 1350 with its reference. The remaining 50 is still due. After verification
   record the final 50 under a different reference. Check Finance > Daily close.
5. Before returning a settled order save verified collection and fees while
   Delivered. Use Returned for a full return or Delivered with returned units
   per item for a partial return. Damaged and missing units are subsets of the
   returned quantity. Only sellable units restock. Record the refund when paid.
   Correct a mistaken posted transaction by reversing with a reason.
6. Workspace > Help has searchable examples. Overview > Today has reminders.
   The customer profile merge keeps the selected saved profile and relinks
   orders, leads and cases. Save edits before merging. Opt-outs take priority.

IMPORTANT ACCOUNTING NOTES
- Existing V3 purchase costs stay unchanged. Historical goods and freight cannot
  be separated automatically. Confirm invoices before correcting old entries.
  If 320 included 20 third-party freight for 6 units, goods should be 300 and
  paid freight 120. Check for an earlier freight expense or supplier posting
  first. Never enter the same payment twice. Do not split supplier-billed freight
  into a third-party payment. Only enter separately paid costs on the receipt.
- FIFO is retained. Stock shows weighted average of the remaining on-hand lots.
  Posted line costs are checked on writes. Retroactive edits that would change
  a fulfilled cost are blocked. No automatic revaluation of historical sales.
  Money remains V3-compatible BDT with two decimals. Receipt allocations and
  issued-cost locks use integer poisha. Reports group sales by order date and
  expenses by payment date. Daily close uses actual posted cash movements.
- Blank collection or fee fields mean estimates. Deposits are manually verified.
  If a courier charge is paid separately, choose Separate, enter the shipping
  portion as Courier charge, include it in total actual fees and post the cash
  outflow as Courier payment. Extra return charges are entered separately.
- Internal parcel references are stored on courier orders. This is one local
  reference per order, with no external booking. Existing orders gain references
  and cost locks on the first save. Check any conflict before retrying.

PRIVACY AND SCOPE
Local single-owner access without login. Anyone using this computer can access
the app while running. Keep the device, database and backups private. Do not
expose the local server to a network. The embedded owner identity is unsuitable
for deployment. No real booking, messaging, employee invitations or automation.
This is a staged local release. Later work includes authenticated team roles,
independent payment approvals, protected file attachments, parcel splits and
partial dispatch, live courier synchronization, automated bank reconciliation,
and remote recovery. The standalone server blocks the hosted admin endpoints.

DEVELOPMENT
Source and build are included. Run npm.cmd test with port 8787 free. Tests use
fictional data in memory and an isolated temporary directory. To edit or rebuild,
run npm.cmd ci then npm.cmd run build. Never commit data/, exports or secrets.
