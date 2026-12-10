// scripts/repair-order-dates.cjs — one-off repair for flattened timestamps.
//
// Before commit 6bc68d7, checkout wrote `createdAt` on orders as a plain
// `{ _methodName: 'serverTimestamp' }` object instead of a Timestamp, and
// cancelling such an order copied that object into the sale movements'
// `occurredAt`. This rebuilds the dates:
//
//   - orders.createdAt            ← the date in the order number (BB-YYMMDD-…),
//                                   at 12:00 Pakistan time (the exact time was
//                                   never stored)
//   - inventory_movements.occurredAt ← the repaired date of the order it
//                                   references, else the movement's createdAt
//
// Usage:
//   node scripts/repair-order-dates.cjs            # dry run
//   node scripts/repair-order-dates.cjs --apply    # back up, then write
//
// --apply saves every touched document as it was to the backup folder and
// writes one audit-log entry. Only broken fields are touched.

const fs = require('fs');
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const APPLY = process.argv.includes('--apply');
const repoRoot = path.resolve(__dirname, '..');
const BACKUP_ROOT = path.resolve(repoRoot, '..', 'BlueBuy_Pre_Clearance_Backup_2026-12-07');
const ACTOR = { uid: null, email: null, label: 'Order date repair script' };

const keyPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  fs
    .readdirSync(repoRoot)
    .filter((f) => /-firebase-adminsdk-.*\.json$/.test(f))
    .map((f) => path.join(repoRoot, f))[0];
if (!keyPath) throw new Error('No service-account key found. Set GOOGLE_APPLICATION_CREDENTIALS.');
const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
initializeApp({ credential: cert(key), projectId: key.project_id });
const db = getFirestore();

const isBroken = (v) => Boolean(v && typeof v === 'object' && '_methodName' in v);

/** BB-261210-33U8 → 10 Dec 2026, 12:00 Pakistan time (07:00 UTC). */
function dateFromOrderNumber(orderNumber) {
  const m = /^BB-(\d{2})(\d{2})(\d{2})-/.exec(orderNumber || '');
  if (!m) return null;
  const [, yy, mm, dd] = m;
  return Timestamp.fromDate(new Date(Date.UTC(2000 + Number(yy), Number(mm) - 1, Number(dd), 7)));
}

const toJson = (data) =>
  JSON.parse(
    JSON.stringify(data, (_k, v) => (v instanceof Timestamp ? v.toDate().toISOString() : v))
  );

(async () => {
  const fixes = []; // { ref, field, value, label, before }
  const orderDates = new Map();
  /** When each order was last changed — for cancelled orders, the cancel time. */
  const orderUpdated = new Map();

  for (const d of (await db.collection('orders').get()).docs) {
    const data = d.data();
    if (data.updatedAt instanceof Timestamp) orderUpdated.set(d.id, data.updatedAt);
    if (!isBroken(data.createdAt)) continue;
    // Never later than the order's last update: noon is a guess, and an order
    // can't have been placed after it was cancelled.
    const fromNumber = dateFromOrderNumber(data.orderId || d.id);
    const updated = data.updatedAt instanceof Timestamp ? data.updatedAt : null;
    const value =
      fromNumber && updated && updated.toMillis() < fromNumber.toMillis() ? updated : fromNumber;
    if (!value) {
      console.warn(`skip order ${d.id}: no date in its number`);
      continue;
    }
    orderDates.set(d.id, value);
    fixes.push({ ref: d.ref, field: 'createdAt', value, label: `order ${d.id}`, before: data });
  }

  for (const d of (await db.collection('inventory_movements').get()).docs) {
    const data = d.data();
    const brokenFields = ['occurredAt', 'createdAt', 'updatedAt'].filter((f) => isBroken(data[f]));
    if (brokenFields.length === 0) continue;
    const ref = data.reference;
    const orderId = ref && ref.kind === 'order' ? ref.id : null;
    const placed = orderId ? orderDates.get(orderId) || dateFromOrderNumber(ref.label) : null;
    // These movements were all written by the cancel/return step, so they were
    // recorded at the order's last update; a restock also *happened* then.
    const recorded = orderId ? orderUpdated.get(orderId) : null;
    const value = {
      occurredAt: data.type === 'sale' ? placed : recorded || placed,
      createdAt: recorded || placed,
      updatedAt: recorded || placed,
    };
    for (const field of brokenFields) {
      if (!value[field]) {
        console.warn(`skip movement ${d.id}.${field}: nothing to rebuild the date from`);
        continue;
      }
      fixes.push({
        ref: d.ref,
        field,
        value: value[field],
        label: `movement ${d.id} (${data.type}, ${ref?.label || '-'})`,
        before: data,
      });
    }
  }

  for (const f of fixes) console.log(`${f.label}: ${f.field} → ${f.value.toDate().toISOString()}`);
  console.log(
    `\n${fixes.length} field(s) to repair.${APPLY ? '' : ' Dry run — add --apply to write.'}`
  );
  if (!APPLY || fixes.length === 0) return;

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(BACKUP_ROOT, `order-date-repair-${stamp}`);
  fs.mkdirSync(backupDir, { recursive: true });
  for (const f of fixes) {
    fs.writeFileSync(
      path.join(backupDir, `${f.ref.parent.id}__${f.ref.id}.json`),
      JSON.stringify(toJson(f.before), null, 2)
    );
  }
  console.log(
    `Backed up ${new Set(fixes.map((f) => f.ref.path)).size} document(s) to ${backupDir}`
  );

  const batch = db.batch();
  for (const f of fixes) batch.update(f.ref, { [f.field]: f.value });
  const now = Timestamp.now();
  batch.create(db.collection('audit_logs').doc(), {
    action: 'data.repaired',
    entity: 'order',
    entityId: 'order-date-repair',
    entityLabel: 'Order and ledger dates',
    summary: `Rebuilt ${fixes.length} flattened timestamp(s) on orders and inventory movements.`,
    before: null,
    after: { repaired: fixes.length },
    actor: ACTOR,
    occurredAt: now,
    createdAt: now,
    updatedAt: now,
  });
  await batch.commit();
  console.log('Applied.');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
