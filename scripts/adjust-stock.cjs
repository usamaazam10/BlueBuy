// scripts/adjust-stock.cjs — set one product's stock to a physical count.
//
// For stock that left outside the website (a WhatsApp or in-person sale), so
// the site can't sell units that no longer exist. Runs from YOUR machine with
// the Admin SDK, like scripts/clearance-catalogue.cjs.
//
// Usage:
//   node scripts/adjust-stock.cjs <product-slug> <counted> "<reason>"           # dry run
//   node scripts/adjust-stock.cjs <product-slug> <counted> "<reason>" --apply   # write
//
// --apply saves the product document as it was to the backup folder, then in
// ONE transaction sets `stock`, appends an `adjustment` to the inventory
// ledger (so stock and ledger still reconcile) and writes an audit-log entry.
// Undo by running it again with the old count.

const fs = require('fs');
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const [slug, countArg, reason] = process.argv.slice(2);
const APPLY = process.argv.includes('--apply');
const counted = Number(countArg);
if (!slug || !Number.isInteger(counted) || counted < 0 || !reason) {
  console.error('Usage: node scripts/adjust-stock.cjs <slug> <counted> "<reason>" [--apply]');
  process.exit(1);
}

const repoRoot = path.resolve(__dirname, '..');
const BACKUP_ROOT = path.resolve(repoRoot, '..', 'BlueBuy_Pre_Clearance_Backup_2026-12-07');
const ACTOR = { uid: null, email: null, label: 'Stock adjustment script' };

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

(async () => {
  const snap = await db.collection('products').where('slug', '==', slug).limit(1).get();
  if (snap.empty) throw new Error(`No product with slug ${slug}`);
  const ref = snap.docs[0].ref;
  const before = snap.docs[0].data();
  if (before.bundleItems?.length) throw new Error('That is a bundle; adjust its parts instead.');
  const from = typeof before.stock === 'number' ? before.stock : 0;
  console.log(`${before.title}: stock ${from} → ${counted} (${reason})`);
  if (from === counted) return console.log('Nothing to change.');
  if (!APPLY) return console.log('DRY RUN — re-run with --apply to write.');

  const file = path.join(
    BACKUP_ROOT,
    `stock-before-${slug}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  );
  fs.writeFileSync(file, JSON.stringify({ id: ref.id, ...before }, null, 2));
  console.log(`Saved the product as it was: ${file}`);

  await db.runTransaction(async (tx) => {
    const live = (await tx.get(ref)).data();
    if (live.stock !== from) throw new Error('Stock changed meanwhile — run it again.');
    const stamp = Timestamp.now();
    tx.update(ref, { stock: counted, updatedAt: stamp });
    tx.create(db.collection('inventory_movements').doc(), {
      productId: ref.id,
      productTitle: live.title,
      productSlug: live.slug,
      type: 'adjustment',
      quantityChange: counted - from,
      stockAfter: counted,
      unitCost: null,
      totalValue: null,
      reference: { kind: 'manual', id: '', label: 'Stock count' },
      reason,
      notes: `Counted ${counted}; system showed ${from}.`,
      createdBy: ACTOR,
      occurredAt: stamp,
      createdAt: stamp,
      updatedAt: stamp,
    });
    tx.create(db.collection('audit_logs').doc(), {
      action: 'inventory.adjusted',
      entity: 'product',
      entityId: ref.id,
      entityLabel: live.title,
      summary: `Stock count: ${from} → ${counted}. ${reason}`,
      before: { stock: from },
      after: { stock: counted },
      actor: ACTOR,
      occurredAt: stamp,
      createdAt: stamp,
      updatedAt: stamp,
    });
  });
  console.log('✔ Stock, ledger and audit log updated in one transaction.');
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
