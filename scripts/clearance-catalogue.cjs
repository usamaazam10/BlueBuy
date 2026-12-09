// scripts/clearance-catalogue.cjs — set up the BLUEBUY FINAL STOCK SALE catalogue.
//
// A one-off ops tool for the 15-day clearance. Runs from YOUR machine with the
// Admin SDK (never in the browser), like scripts/set-role.cjs.
//
// Setup (one time, per terminal):
//   export GOOGLE_APPLICATION_CREDENTIALS="/absolute/path/to/service-account.json"
//
// Usage:
//   node scripts/clearance-catalogue.cjs                 # DRY RUN: backup + print every change, write nothing
//   node scripts/clearance-catalogue.cjs --apply         # backup, then write all changes in ONE atomic batch
//   node scripts/clearance-catalogue.cjs --rollback <file.json>   # undo an --apply using its rollback file
//
// Every run first exports EVERY Firestore collection (orders, customers, ledger,
// finance, catalogue, CMS) read-only into the backup folder below, and checks the
// files read back. --apply also writes a rollback file there, recording the
// before/after of every field it changed.
//
// What --apply does (nothing is deleted):
//   • Categories: Toys → "Fun & Gadgets", Jewellery → "Fashion Jewellery",
//     Personal Care & Electronics → "Personal Care" (hidden until the trimmer
//     photo arrives), new "Cleaning Essentials", Mobile & Car Accessories hidden.
//   • The 14 clearance products: launch price (no sale/strike-through price),
//     physical stock count, purchase cost, new category. Stock changes are
//     written to the inventory ledger as `adjustment` movements, so stock and
//     ledger still reconcile.
//   • Hair trimmer listing hidden (photo pending). Duplicate listings hidden.
//   • Every other active product hidden (active: false — reversible, untouched).
//   • Bundle products created (their stock comes from their components).
//   • Announcement bar switched on with the sale message.
//   • An audit-log entry for every change.

const fs = require('fs');
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');

// Credentials: GOOGLE_APPLICATION_CREDENTIALS when set, otherwise the
// (git-ignored) service-account key in the repo root, so the script works from
// any shell. The project id is read from the key — the SDK can't detect it alone.
function loadCredential() {
  const repoRoot = path.resolve(__dirname, '..');
  const keyPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    fs
      .readdirSync(repoRoot)
      .filter((f) => /-firebase-adminsdk-.*\.json$/.test(f))
      .map((f) => path.join(repoRoot, f))[0];
  if (!keyPath || !fs.existsSync(keyPath)) {
    throw new Error('No service-account key found. Set GOOGLE_APPLICATION_CREDENTIALS.');
  }
  const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  return { credential: cert(key), projectId: key.project_id };
}

const { credential, projectId } = loadCredential();
initializeApp({ credential, projectId });
const db = getFirestore();
console.log(`Project: ${projectId}`);

const BACKUP_ROOT = path.resolve(__dirname, '..', '..', 'BlueBuy_Pre_Clearance_Backup_2026-12-07');
const ACTOR = { uid: null, email: null, label: 'Clearance setup script' };
const SETUP_LABEL = 'Final Stock Sale setup';
const SKIP_BACKUP = new Set(['analytics_events', 'analytics_daily']);

// ───────────────────────────── The plan ─────────────────────────────────────

const CATEGORY_IDS = {
  fun: 'dPyHpzDEnlKOOj5WTCx5', // was "Toys"
  personal: '9H2hnBXfQB2aEtotqN4h', // was "Personal Care & Electronics"
  jewellery: 'Et2qB56mCkKo9HHf1fTJ', // was "Jewellery"
  mobile: 'HvW80sTc4iyhy5y8mTz9', // "Mobile & Car Accessories" — emptied, hidden
  cleaning: 'cleaning-essentials', // created by this script
};

// Combo covers and category tiles: composited from the products' own photos
// (no generated or stock imagery), uploaded to Cloudinary. See
// scripts/clearance-assets.json.
const ASSETS = require('./clearance-assets.json');

/** Category tile fields from an uploaded asset. */
const tile = (key) => ({ image: ASSETS[key].url, imagePublicId: ASSETS[key].publicId });

// Tiles show only products in stock (the old ones showed toys and jewellery
// the store doesn't sell), and every live category is featured so all three
// appear under "Shop by category".
const CATEGORY_CHANGES = [
  {
    id: CATEGORY_IDS.fun,
    set: {
      name: 'Fun & Gadgets',
      slug: 'fun-gadgets',
      sortOrder: 0,
      active: true,
      featured: true,
      ...tile('category-fun-gadgets'),
    },
  },
  {
    id: CATEGORY_IDS.jewellery,
    set: {
      name: 'Fashion Jewellery',
      slug: 'fashion-jewellery',
      sortOrder: 1,
      active: true,
      featured: true,
      ...tile('category-fashion-jewellery'),
    },
  },
  {
    id: CATEGORY_IDS.cleaning,
    set: { active: true, featured: true, ...tile('category-cleaning-essentials') },
    // Created by NEW_CATEGORY on the first run; skipped until it exists.
    optional: true,
  },
  {
    id: CATEGORY_IDS.personal,
    set: {
      name: 'Personal Care',
      slug: 'personal-care',
      sortOrder: 3,
      active: true,
      featured: true,
      ...tile('category-personal-care'),
    },
  },
  { id: CATEGORY_IDS.mobile, set: { active: false } },
];

const NEW_CATEGORY = {
  id: CATEGORY_IDS.cleaning,
  data: {
    name: 'Cleaning Essentials',
    slug: 'cleaning-essentials',
    description: 'Cleaning essentials for your screens and everyday things.',
    image: null,
    imagePublicId: null,
    parentId: null,
    productCount: 0,
    featured: false,
    sortOrder: 2,
    active: true,
    seoTitle: '',
    seoDescription: '',
    metaKeywords: [],
  },
};

// Clearance pricing (v2, owner-approved): every product shows its PREVIOUS
// selling price on bluebuy.store struck through (`was` → `price`), and sells at
// the clearance price (`now` → `salePrice`). The "was" figures are the prices
// the site actually charged before the sale, so the discount shown is genuine.
// slug → was, now, physical stock, purchase cost, category, visibility.
const PRODUCTS = [
  {
    slug: 'bubble-gun-toy-for-kids-fun-automatic-bubble-blaster',
    was: 1400,
    now: 999,
    stock: 3, // 4 counted on 7 Dec; 1 sold outside the website (adjusted 9 Dec)
    cost: 500,
    cat: 'fun',
  },
  { slug: 'lcd-writing-tablet-for-kids', was: 700, now: 549, stock: 4, cost: 230, cat: 'fun' },
  {
    slug: 'ven-dens-vd-pb058-10000mah-power-bank-with-4-built-in-charging-cables',
    was: 2499,
    now: 2199,
    stock: 2,
    cost: 1450,
    cat: 'fun',
  },
  {
    slug: 'vacuum-magnetic-phone-holder-for-car-360-adjustable-mount',
    was: 1500,
    now: 1099,
    stock: 2,
    cost: 550,
    cat: 'fun',
  },
  {
    slug: 'clean-clear-screen-cleaner-spray-for-mobile-laptop-screens',
    was: 250,
    now: 199,
    stock: 9,
    cost: 100,
    cat: 'cleaning',
    // The old photos showed a facial-spray label; these carry the real
    // product's wording ("Mobile Screen Cleaner & Multisurfaces").
    galleryAssets: ['spray-screen-cleaner', 'spray-screen-cleaner-office'],
    note: 'The cleaning cloth in the photo shows how to use the spray; it is not part of this product.',
  },
  {
    slug: 'elegant-crystal-studded-silver-necklace-set',
    was: 1199,
    now: 849,
    stock: 4,
    cost: 300,
    cat: 'jewellery',
  },
  {
    slug: 'elegant-butterfly-adjustable-stainless-steel-ring',
    was: 250,
    now: 199,
    stock: 35,
    cost: 95,
    cat: 'jewellery',
  },
  {
    slug: 'double-layer-necklace-set-stainless-steel',
    was: 900,
    now: 699,
    stock: 3,
    cost: 310,
    cat: 'jewellery',
  },
  {
    slug: 'korean-jewellery-small-clock-pendant-necklace-stainless-steel',
    was: 500,
    now: 399,
    stock: 3,
    cost: 170,
    cat: 'jewellery',
  },
  {
    slug: 'white-heart-crystal-curb-chain-bracelet-stainless-steel',
    was: 800,
    now: 649,
    stock: 2,
    cost: 405,
    cat: 'jewellery',
  },
  {
    slug: 'korean-crystal-flower-pendant-necklace-set-jewellery',
    was: 490,
    now: 349,
    stock: 1,
    cost: 150,
    cat: 'jewellery',
  },
  {
    slug: 'korean-crystal-crown-round-pendant-necklace-set',
    was: 490,
    now: 349,
    stock: 2,
    cost: 150,
    cat: 'jewellery',
  },
  {
    slug: 'elegant-korean-butterfly-crystal-necklace-stainless-steel-set',
    was: 490,
    now: 349,
    stock: 1,
    cost: 150,
    cat: 'jewellery',
  },
  {
    slug: 'vintage-t9-hair-trimmer',
    was: 1199,
    now: 899,
    stock: 7,
    cost: 500,
    cat: 'personal',
  },
];

const S = {
  gun: 'bubble-gun-toy-for-kids-fun-automatic-bubble-blaster',
  tablet: 'lcd-writing-tablet-for-kids',
  ring: 'elegant-butterfly-adjustable-stainless-steel-ring',
  crystalSet: 'elegant-crystal-studded-silver-necklace-set',
  clock: 'korean-jewellery-small-clock-pendant-necklace-stainless-steel',
  flower: 'korean-crystal-flower-pendant-necklace-set-jewellery',
  crown: 'korean-crystal-crown-round-pendant-necklace-set',
  butterfly: 'elegant-korean-butterfly-crystal-necklace-stainless-steel-set',
  double: 'double-layer-necklace-set-stainless-steel',
  trimmer: 'vintage-t9-hair-trimmer',
  bracelet: 'white-heart-crystal-curb-chain-bracelet-stainless-steel',
  holder: 'vacuum-magnetic-phone-holder-for-car-360-adjustable-mount',
  powerBank: 'ven-dens-vd-pb058-10000mah-power-bank-with-4-built-in-charging-cables',
  spray: 'clean-clear-screen-cleaner-spray-for-mobile-laptop-screens',
};

/** A product's clearance selling price, for "you pay only the main item" offers. */
const nowPrice = (slug) => PRODUCTS.find((p) => p.slug === slug).now;

// No scarcity or stock-ending wording anywhere (owner's rule, 9 Dec 2026).
const SALE_NOTE = 'Bundle price — less than buying each item separately.';

// A bundle's struck-through price is what its items cost bought separately at
// the clearance prices, so "Save PKR X" is exactly the combo saving.
//
// Stock-clearing offers (owner-approved 9 Dec 2026): the slow-moving small
// items (35 rings, 9 sprays) ride along FREE with a main item, at the main
// item's own price, so each offer still clears cost with margin to spare.
function freeRingCombo(necklaceSlug, necklaceName, cover) {
  const price = nowPrice(necklaceSlug);
  return {
    slug: `butterfly-ring-${necklaceSlug.split('-').slice(0, 4).join('-')}-combo`,
    title: `${necklaceName} + FREE Butterfly Ring`,
    shortDescription: `Get the ${necklaceName} at its own price, PKR ${price.toLocaleString('en-US')}, and an Elegant Butterfly Adjustable Ring free.`,
    description: [
      `Buy the ${necklaceName} and the Elegant Butterfly Adjustable Ring comes free — you pay only PKR ${price.toLocaleString('en-US')}.`,
      '',
      "What's in the box",
      `• 1 × ${necklaceName}`,
      '• 1 × Elegant Butterfly Adjustable Ring (free)',
      '',
      'Good to know',
      '• The ring is adjustable, so it fits most fingers',
      '• A ready gift set for weddings, Eid or birthdays',
      '',
      SALE_NOTE,
    ].join('\n'),
    price,
    cover,
    cat: 'jewellery',
    items: [
      { slug: S.ring, quantity: 1 },
      { slug: necklaceSlug, quantity: 1 },
    ],
  };
}

/** A main item with one free screen-cleaner spray, at the main item's own price. */
function freeSprayCombo({ slug, mainSlug, mainName, title, cover, cat, why }) {
  const price = nowPrice(mainSlug);
  return {
    slug,
    title,
    shortDescription: `The ${mainName} at its own price, PKR ${price.toLocaleString('en-US')}, with a screen cleaner spray free.`,
    description: [
      `${why} Buy the ${mainName} and get a screen cleaner spray free — you pay only PKR ${price.toLocaleString('en-US')}.`,
      '',
      "What's in the box",
      `• 1 × ${mainName}`,
      '• 1 × Clean & Clear Mobile Screen Cleaner spray (free)',
      '',
      'Delivery & payment',
      '• Delivered across Pakistan in 2–4 working days after we confirm your order',
      '• Flat PKR 250 delivery · cash on delivery',
      '',
      SALE_NOTE,
    ].join('\n'),
    price,
    cover,
    cat,
    items: [
      { slug: mainSlug, quantity: 1 },
      { slug: S.spray, quantity: 1 },
    ],
  };
}

const BUNDLES = [
  {
    slug: 'kids-fun-combo-bubble-gun-lcd-writing-tablet',
    title: 'Kids Fun Combo – Bubble Gun + LCD Writing Tablet',
    // Campaign focus product (Meta ads land here). Copy follows the operating
    // guide's landing-page structure: outcome → what's in the box → why → how
    // to use → delivery, payment & replacement → FAQ. Every fact is confirmed by
    // the owner: 7 Dec 2026 (2 × AA not included, bubble liquid included, ages
    // 3+) and 9 Dec 2026 (stylus included, lock switch, tablet needs no
    // batteries, 2–4 working-day delivery, free replacement if damaged —
    // report within 3 days). The product page lays out headings, bullets and
    // Q:/A: lines as sections and an FAQ (src/lib/product-content.ts).
    shortDescription:
      'Bubble play outside, quiet drawing time inside: 1 × Bubble Gun with bubble liquid + 1 × 8.5-inch LCD Writing Tablet with stylus, for less than buying them separately.',
    description: [
      "Bubbles outside, quiet drawing time inside — one combo that keeps kids happily busy. The Bubble Gun turns the garden, the park or a birthday party into bubble play, and the 8.5-inch LCD Writing Tablet is ready for drawing, doodling and handwriting practice when it's time to sit down.",
      '',
      "What's in the box",
      '• 1 × Bubble Gun Toy',
      '• Bubble liquid, so play can start the day it arrives',
      '• 1 × 8.5-inch LCD Writing Tablet',
      '• 1 × Stylus pen for the tablet',
      '',
      'Why parents pick this combo',
      '• Two kinds of play: active outdoor fun plus calm drawing and writing time',
      '• Reusable writing surface — doodles, spellings and sums without using up paper',
      '• Lock switch keeps a drawing on the screen until you choose to erase it',
      '• Slim and light enough to slip into a school bag',
      '• A ready gift for birthdays, Eid or a play date — two presents in one parcel',
      '• Costs less than buying both items separately',
      '',
      'How to use',
      '• Bubble Gun: fit 2 × AA batteries, add the bubble liquid and press the trigger',
      '• Tablet: write or draw with the stylus, then press the erase button to clear the screen',
      '• Slide the lock switch on to stop a drawing being erased by accident',
      '',
      'Good to know',
      '• Suitable for ages 3+',
      '• The Bubble Gun runs on 2 × AA batteries (not included) — keep a pair ready for the day it arrives',
      '• The LCD Writing Tablet needs no batteries',
      '',
      'Delivery, payment & replacement',
      '• Delivered across Pakistan in 2–4 working days after we confirm your order',
      '• Flat PKR 250 delivery, shown before you place your order',
      '• Cash on delivery — no card details needed',
      '• Arrived damaged or not working? Message us on WhatsApp within 3 days of delivery and we will send a free replacement',
      '',
      'Questions & answers',
      'Q: Are batteries included?',
      'A: The Bubble Gun needs 2 × AA batteries, which are not included. The LCD Writing Tablet needs no batteries.',
      'Q: Is bubble liquid included?',
      'A: Yes. Bubble liquid comes in the box, so kids can start playing straight away.',
      'Q: Does the tablet come with a pen?',
      'A: Yes, a stylus pen is included.',
      'Q: What age is this combo for?',
      'A: Ages 3 and up.',
      'Q: How long does delivery take, and what does it cost?',
      'A: 2–4 working days across Pakistan after we confirm your order, with a flat PKR 250 delivery charge.',
      'Q: How do I pay?',
      'A: Cash on delivery. You pay when the parcel arrives — no card details needed.',
      'Q: What if something arrives damaged or does not work?',
      'A: Message us on WhatsApp within 3 days of delivery and we will send a free replacement.',
      '',
      SALE_NOTE,
    ].join('\n'),
    tags: [
      'Bubble Gun + 8.5-inch LCD Writing Tablet with stylus',
      'Bubble liquid included · ages 3+',
      'Delivered in 2–4 working days, cash on delivery',
      'Free replacement if it arrives damaged',
      'Ready-made gift for birthdays and Eid',
    ],
    specifications: [
      { label: 'Age', value: '3+' },
      { label: 'Bubble Gun power', value: '2 × AA batteries (not included)' },
      { label: 'Bubble liquid', value: 'Included' },
      { label: 'Tablet screen', value: '8.5-inch LCD writing surface' },
      { label: 'Tablet power', value: 'No batteries needed' },
      { label: 'Stylus pen', value: 'Included' },
      { label: 'Erasing', value: 'One-touch erase button, with lock switch' },
      { label: 'Delivery', value: '2–4 working days across Pakistan · PKR 250' },
    ],
    seoTitle: 'Kids Fun Combo – Bubble Gun + 8.5" LCD Writing Tablet | BlueBuy',
    metaKeywords: [
      'kids combo',
      'bubble gun',
      'lcd writing tablet',
      'kids gift Pakistan',
      'birthday gift for kids',
      'drawing tablet for kids',
      'bubble toy',
      'cash on delivery',
    ],
    imagesAfterCover: ['kids-fun-combo-in-the-box'],
    imagesAtEnd: ['kids-fun-combo-benefits', 'kids-fun-combo-offer'],
    price: 1299,
    cover: 'kids-fun-combo',
    cat: 'fun',
    items: [
      { slug: S.gun, quantity: 1 },
      { slug: S.tablet, quantity: 1 },
    ],
  },
  {
    slug: 'butterfly-ring-trio',
    title: 'Butterfly Ring Trio – 3 Adjustable Butterfly Rings',
    shortDescription: '3 × Elegant Butterfly Adjustable Ring at a trio price — keep one, gift two.',
    description: `Three Elegant Butterfly Adjustable Rings in one order — keep one and share the others. ${SALE_NOTE}`,
    price: 449,
    active: false, // retired 9 Dec: three identical rings is not an attractive gift
    cover: 'butterfly-ring-trio',
    cat: 'jewellery',
    items: [{ slug: S.ring, quantity: 3 }],
  },
  {
    slug: 'butterfly-ring-5-pack',
    title: 'Butterfly Ring 5-Pack – 5 Adjustable Butterfly Rings',
    shortDescription:
      '5 × Elegant Butterfly Adjustable Ring for PKR 699 — one for you and four to gift.',
    description: [
      'Five Elegant Butterfly Adjustable Rings in one order — easy gifts for sisters, cousins and friends, or favours for a mehndi or birthday.',
      '',
      "What's in the box",
      '• 5 × Elegant Butterfly Adjustable Ring',
      '',
      'Good to know',
      '• Adjustable, so each ring fits most fingers',
      '',
      SALE_NOTE,
    ].join('\n'),
    price: 699,
    active: false, // retired 9 Dec: nobody wants five of the same ring
    cover: 'offer-ring-5-pack',
    cat: 'jewellery',
    items: [{ slug: S.ring, quantity: 5 }],
  },
  freeRingCombo(S.flower, 'Crystal Flower Pendant Necklace', 'ring-flower'),
  freeRingCombo(S.crown, 'Crystal Crown Round Pendant Necklace', 'ring-crown'),
  freeRingCombo(S.butterfly, 'Butterfly Crystal Necklace', 'ring-butterfly'),
  freeRingCombo(S.clock, 'Small Clock Pendant Necklace', 'ring-clock'),
  freeRingCombo(S.crystalSet, 'Crystal-Studded Silver Necklace Set', 'ring-crystal'),
  freeRingCombo(S.double, 'Double Layer Necklace Set', 'ring-double'),
  {
    ...freeRingCombo(S.bracelet, 'White Heart Crystal Bracelet', 'offer-bracelet-free-ring'),
    slug: 'white-heart-bracelet-free-ring-combo',
  },
  freeSprayCombo({
    slug: 'car-phone-holder-free-screen-cleaner',
    mainSlug: S.holder,
    mainName: 'Vacuum Magnetic Car Phone Holder',
    title: 'Car Phone Holder + FREE Screen Cleaner',
    cover: 'offer-holder-free-spray',
    cat: 'fun',
    why: 'Keep your phone in view on the dashboard and its screen spotless.',
  }),
  freeSprayCombo({
    slug: 'power-bank-free-screen-cleaner',
    mainSlug: S.powerBank,
    mainName: 'Ven-Dens 10000mAh Power Bank',
    title: 'Power Bank + FREE Screen Cleaner',
    cover: 'offer-powerbank-free-spray',
    cat: 'fun',
    why: 'Charge on the go with the built-in cables, and keep your screen clean too.',
  }),
  {
    slug: 'hair-trimmer-twin-pack',
    title: 'Hair Trimmer Twin Pack – 2 Hair Trimmers',
    shortDescription: '2 × Hair Trimmer at a twin-pack price.',
    description: `Two hair trimmers in one order — one for you, one to share. ${SALE_NOTE}`,
    price: 1599,
    active: false, // retired 9 Dec: replaced by the His & Hers gift set
    cover: 'trimmer-twin-pack',
    cat: 'personal',
    items: [{ slug: S.trimmer, quantity: 2 }],
  },
  {
    // High-margin gift for couples, weddings and Eid — a worthwhile ad target.
    slug: 'his-hers-gift-set',
    title: 'His & Hers Gift Set – Vintage T9 Trimmer + Crystal Necklace Set',
    shortDescription:
      'A gift for two: the Vintage T9 Hair Trimmer for him and the Crystal-Studded Silver Necklace Set for her.',
    description: [
      'One parcel, two happy people. The Vintage T9 Hair Trimmer for him and the Elegant Crystal-Studded Silver Necklace Set for her — an easy gift for a wedding, an anniversary or Eid.',
      '',
      "What's in the box",
      '• 1 × Vintage T9 Hair Trimmer — cordless and rechargeable, with 4 guide combs (1.5, 2, 3 and 4 mm), a USB charging cable, a cleaning brush and oil',
      '• 1 × Elegant Crystal-Studded Silver Necklace Set',
      '',
      'Delivery & payment',
      '• Delivered across Pakistan in 2–4 working days after we confirm your order',
      '• Flat PKR 250 delivery · cash on delivery',
      '• Arrived damaged or not working? Message us on WhatsApp within 3 days of delivery and we will send a free replacement',
      '',
      SALE_NOTE,
    ].join('\n'),
    tags: [
      'Trimmer for him + necklace set for her',
      'Ready-made wedding, anniversary and Eid gift',
      'Cash on delivery across Pakistan',
    ],
    price: 1599,
    cover: 'offer-his-hers-gift-set',
    cat: 'personal',
    items: [
      { slug: S.trimmer, quantity: 1 },
      { slug: S.crystalSet, quantity: 1 },
    ],
  },
];

const BANNER = {
  message: 'Free gifts with jewellery & gadgets · Kids Fun Combo PKR 1,299 · Cash on delivery',
  linkHref: '/products/',
  linkLabel: 'Shop offers',
  active: true,
};

const HERO_BANNERS = [
  {
    id: 'hero-jewellery-free-ring',
    title: 'Jewellery gift sets with a FREE ring',
    subtitle: 'Every necklace and bracelet set comes with a Butterfly Ring — free.',
    ctaLabel: 'Shop gift sets',
    href: '/products?category=fashion-jewellery',
  },
  {
    id: 'hero-kids-fun-combo',
    title: 'Bubbles outside. Drawing inside.',
    subtitle: 'Bubble Gun + 8.5" LCD Writing Tablet — both for PKR 1,299.',
    ctaLabel: 'Shop the combo',
    href: '/product/kids-fun-combo-bubble-gun-lcd-writing-tablet',
  },
  {
    id: 'hero-gadgets-free-cleaner',
    title: 'Gadgets with a FREE screen cleaner',
    subtitle: 'Power bank or car phone holder — the screen cleaner is on us.',
    ctaLabel: 'Shop gadgets',
    href: '/products?category=fun-gadgets',
  },
  {
    id: 'hero-his-hers-gift-set',
    title: 'His & Hers gift set — PKR 1,599',
    subtitle: 'Vintage T9 trimmer for him, crystal necklace set for her. Cash on delivery.',
    ctaLabel: 'Shop the gift set',
    href: '/product/his-hers-gift-set',
  },
];

// ───────────────────────────── Helpers ──────────────────────────────────────

const now = () => new Date().toISOString().replace(/[:.]/g, '-');

function serialise(value) {
  if (value instanceof Timestamp) return { __timestamp: value.toDate().toISOString() };
  if (Array.isArray(value)) return value.map(serialise);
  if (value && typeof value === 'object' && value.constructor === Object) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, serialise(v)]));
  }
  if (value && typeof value === 'object' && typeof value.path === 'string')
    return { __ref: value.path };
  return value;
}

// One query per collection. The app stores no subcollections, and probing each
// document for them costs a network round trip per doc (minutes on analytics).
async function dumpCollection(ref) {
  const snap = await ref.get();
  return snap.docs.map((d) => ({ id: d.id, data: serialise(d.data()) }));
}

/** Read-only export of every collection, verified by reading each file back. */
async function backupEverything(label) {
  const dir = path.join(BACKUP_ROOT, `admin-export-${label}-${now()}`);
  fs.mkdirSync(dir, { recursive: true });
  const counts = {};
  for (const col of await db.listCollections()) {
    // Anonymous visitor telemetry: thousands of docs, no business value to
    // restore, and re-reading it on every run exhausted the free-plan daily
    // read quota (which also blocks checkout). Business data is all kept.
    if (SKIP_BACKUP.has(col.id)) {
      console.log(`  skipping ${col.id} (visitor statistics)`);
      continue;
    }
    process.stdout.write(`  backing up ${col.id}… `);
    const docs = await dumpCollection(col);
    console.log(docs.length);
    const file = path.join(dir, `${col.id}.json`);
    fs.writeFileSync(file, JSON.stringify(docs, null, 2));
    const check = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (check.length !== docs.length) throw new Error(`Backup verification failed for ${col.id}`);
    counts[col.id] = docs.length;
  }
  fs.writeFileSync(
    path.join(dir, '_manifest.json'),
    JSON.stringify({ exportedAt: new Date().toISOString(), counts }, null, 2)
  );
  for (const f of fs.readdirSync(dir)) fs.chmodSync(path.join(dir, f), 0o444);
  console.log(`✔ Backup verified: ${dir}`);
  console.log(
    '  ',
    Object.entries(counts)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ')
  );
  return dir;
}

function sameValue(a, b) {
  return JSON.stringify(serialise(a)) === JSON.stringify(serialise(b));
}

/** Only the fields that actually change, with their before values. */
function diff(current, wanted) {
  const set = {};
  const before = {};
  for (const [key, value] of Object.entries(wanted)) {
    if (!sameValue(current[key], value)) {
      set[key] = value;
      before[key] = current[key] === undefined ? { __absent: true } : current[key];
    }
  }
  return { set, before };
}

function primaryImage(product) {
  const gallery = [...(product.gallery || [])].sort((a, b) => a.sortOrder - b.sortOrder);
  return gallery[0] || null;
}

// ───────────────────────────── Plan builder ─────────────────────────────────

async function buildPlan() {
  const productSnap = await db.collection('products').get();
  const products = productSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const bySlug = new Map(products.map((p) => [p.slug, p]));

  for (const p of PRODUCTS) {
    if (!bySlug.has(p.slug)) throw new Error(`Product not found: ${p.slug}`);
  }

  const brandId = bySlug.get(S.gun).brandId;
  const ops = []; // { kind, path, set?, before?, create?, label, audit, movement? }

  // Stock was already set by an earlier --apply? Then never overwrite it — by
  // now real orders may have moved it.
  const priorSetup = await db
    .collection('inventory_movements')
    .where('reference.label', '==', SETUP_LABEL)
    .limit(1)
    .get();
  const setStock = priorSetup.empty;
  if (!setStock)
    console.log('ℹ Stock was already set by an earlier run — stock is left as it is now.');

  // Categories
  for (const change of CATEGORY_CHANGES) {
    const snap = await db.collection('categories').doc(change.id).get();
    if (!snap.exists) {
      if (change.optional) continue;
      throw new Error(`Category not found: ${change.id}`);
    }
    const { set, before } = diff(snap.data(), change.set);
    if (Object.keys(set).length) {
      ops.push({
        kind: 'update',
        path: `categories/${change.id}`,
        set,
        before,
        label: snap.data().name,
        entity: 'category',
        action: 'cms.updated',
      });
    }
  }
  const newCat = await db.collection('categories').doc(NEW_CATEGORY.id).get();
  if (!newCat.exists) {
    ops.push({
      kind: 'create',
      path: `categories/${NEW_CATEGORY.id}`,
      create: NEW_CATEGORY.data,
      label: NEW_CATEGORY.data.name,
      entity: 'category',
      action: 'cms.updated',
    });
  }

  // The 14 clearance products
  const keep = new Set(PRODUCTS.map((p) => p.slug));
  for (const p of PRODUCTS) {
    const current = bySlug.get(p.slug);
    const wanted = {
      price: p.was,
      salePrice: p.now,
      costPrice: p.cost,
      categoryId: CATEGORY_IDS[p.cat],
      active: p.active ?? true,
    };
    if (setStock) wanted.stock = p.stock;
    if (p.galleryAssets) {
      wanted.gallery = p.galleryAssets.map((key, index) => {
        const asset = ASSETS[key];
        return {
          id: `${p.slug}-${key}`,
          url: asset.url,
          publicId: asset.publicId,
          alt: asset.alt ?? current.title,
          width: asset.width,
          height: asset.height,
          format: asset.format,
          bytes: asset.bytes,
          sortOrder: index,
          isPrimary: index === 0,
        };
      });
      wanted.thumbnail = wanted.gallery[0].url;
    }
    if (p.note && !String(current.description ?? '').includes(p.note)) {
      wanted.description = `${current.description ?? ''}\n\n${p.note}`.trim();
    }
    const { set, before } = diff(current, wanted);
    if (!Object.keys(set).length) continue;
    const op = {
      kind: 'update',
      path: `products/${current.id}`,
      set,
      before,
      label: current.title,
      entity: 'product',
      action: 'product.updated',
    };
    if ('stock' in set) {
      const from = typeof current.stock === 'number' ? current.stock : 0;
      op.movement = {
        productId: current.id,
        productTitle: current.title,
        productSlug: current.slug,
        type: 'adjustment',
        quantityChange: p.stock - from,
        stockAfter: p.stock,
        unitCost: null,
        totalValue: null,
        reference: { kind: 'manual', id: '', label: SETUP_LABEL },
        reason: 'Pre-clearance physical stock count',
        notes: `Counted ${p.stock}; system showed ${from}.`,
      };
    }
    ops.push(op);
  }

  // Everything else that is active and not a bundle → hidden
  for (const product of products) {
    if (keep.has(product.slug) || product.bundleItems?.length || product.active !== true) continue;
    ops.push({
      kind: 'update',
      path: `products/${product.id}`,
      set: { active: false },
      before: { active: product.active },
      label: product.title,
      entity: 'product',
      action: 'product.updated',
      note: 'hidden (not in clearance stock)',
    });
  }

  // Bundles
  for (const bundle of BUNDLES) {
    const components = bundle.items.map((item) => ({
      product: bySlug.get(item.slug),
      quantity: item.quantity,
    }));
    const cost = components.reduce(
      (sum, c) => sum + PRODUCTS.find((p) => p.slug === c.product.slug).cost * c.quantity,
      0
    );
    if (cost > bundle.price)
      throw new Error(`Bundle ${bundle.slug} is priced below cost (${cost})`);
    // Struck-through price = the items bought separately at clearance prices.
    const separately = components.reduce(
      (sum, c) => sum + PRODUCTS.find((p) => p.slug === c.product.slug).now * c.quantity,
      0
    );
    if (bundle.price >= separately)
      throw new Error(`Bundle ${bundle.slug} saves nothing vs buying separately (${separately})`);
    const gallery = [];
    const cover = bundle.cover ? ASSETS[bundle.cover] : null;
    if (cover) {
      gallery.push({
        id: `${bundle.slug}-cover`,
        url: cover.url,
        publicId: cover.publicId,
        alt: bundle.title,
        width: cover.width,
        height: cover.height,
        format: cover.format,
        bytes: cover.bytes,
        sortOrder: 0,
        isPrimary: true,
      });
    }
    // Extra uploaded slides: some right after the cover, the rest at the end.
    const pushAsset = (key) => {
      const asset = ASSETS[key];
      if (!asset) throw new Error(`Missing asset ${key} in clearance-assets.json`);
      gallery.push({
        id: `${bundle.slug}-${key}`,
        url: asset.url,
        publicId: asset.publicId,
        alt: `${bundle.title} – ${asset.alt ?? key.replace(/-/g, ' ')}`,
        width: asset.width,
        height: asset.height,
        format: asset.format,
        bytes: asset.bytes,
        sortOrder: gallery.length,
        isPrimary: gallery.length === 0,
      });
    };
    (bundle.imagesAfterCover ?? []).forEach(pushAsset);
    for (const c of components) {
      const image = primaryImage(c.product);
      if (image && !gallery.some((g) => g.publicId === image.publicId)) {
        gallery.push({
          ...image,
          alt: c.product.title,
          id: `${bundle.slug}-${gallery.length}`,
          sortOrder: gallery.length,
          isPrimary: gallery.length === 0,
        });
      }
    }
    (bundle.imagesAtEnd ?? []).forEach(pushAsset);
    const data = {
      slug: bundle.slug,
      title: bundle.title,
      description: bundle.description,
      shortDescription: bundle.shortDescription,
      price: separately,
      salePrice: bundle.price,
      currency: 'PKR',
      categoryId: CATEGORY_IDS[bundle.cat],
      brandId,
      gallery,
      thumbnail: gallery[0]?.url ?? '',
      rating: 0,
      reviewCount: 0,
      stock: 0, // ignored for bundles — availability comes from the components
      costPrice: cost,
      averageCost: null,
      lastPurchaseCost: null,
      reorderLevel: 0,
      lowStockThreshold: null,
      bundleItems: components.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
      tags: bundle.tags ?? ['Special offer', 'Bundle deal'],
      specifications: [
        ...components.map((c) => ({
          label: 'Includes',
          value: `${c.quantity} × ${c.product.title}`,
        })),
        ...(bundle.specifications ?? []),
      ],
      featured: true,
      active: bundle.active ?? true,
      seoTitle: bundle.seoTitle ?? '',
      seoDescription: bundle.shortDescription,
      metaKeywords: bundle.metaKeywords ?? [],
    };
    const existing = bySlug.get(bundle.slug);
    if (existing) {
      const { set, before } = diff(existing, data);
      if (Object.keys(set).length) {
        ops.push({
          kind: 'update',
          path: `products/${existing.id}`,
          set,
          before,
          label: bundle.title,
          entity: 'product',
          action: 'product.updated',
        });
      }
    } else {
      ops.push({
        kind: 'create',
        path: `products/${bundle.slug}`,
        create: data,
        label: `${bundle.title} — PKR ${bundle.price} (cost ${cost})`,
        entity: 'product',
        action: 'product.created',
      });
    }
  }

  // Homepage curation: the slideshow and "Shop by category" pointed at hidden
  // products and categories. Point them at what is actually on sale.
  const homepageRef = db.collection('homepage').doc('main');
  const homepageSnap = await homepageRef.get();
  if (homepageSnap.exists) {
    const idOf = (slug) => bySlug.get(slug)?.id ?? slug; // bundles use their slug as id
    const { set, before } = diff(homepageSnap.data(), {
      featuredCategoryIds: [
        CATEGORY_IDS.fun,
        CATEGORY_IDS.jewellery,
        CATEGORY_IDS.personal,
        CATEGORY_IDS.cleaning,
      ],
      // Photo slides (1600×800, real product photos, copy overlaid by the site).
      heroBanners: HERO_BANNERS.map((banner) => ({
        id: banner.id,
        image: ASSETS[banner.id].url,
        title: banner.title,
        subtitle: banner.subtitle,
        ctaLabel: banner.ctaLabel,
        href: banner.href,
      })),
      heroProductIds: [
        'kids-fun-combo-bubble-gun-lcd-writing-tablet',
        'his-hers-gift-set',
        idOf('ven-dens-vd-pb058-10000mah-power-bank-with-4-built-in-charging-cables'),
        'butterfly-ring-elegant-crystal-studded-silver-combo',
        idOf(S.gun),
      ],
    });
    if (Object.keys(set).length) {
      ops.push({
        kind: 'update',
        path: 'homepage/main',
        set,
        before,
        label: 'Homepage curation',
        entity: 'cms',
        action: 'cms.updated',
      });
    }
  }

  // Announcement bar
  const banners = await db.collection('banners').where('placement', '==', 'announcement').get();
  if (banners.empty) {
    ops.push({
      kind: 'create',
      path: 'banners/final-stock-sale',
      create: { ...BANNER, placement: 'announcement', background: '', sortOrder: 0 },
      label: 'Announcement bar',
      entity: 'cms',
      action: 'cms.updated',
    });
  } else {
    const doc = banners.docs[0];
    const { set, before } = diff(doc.data(), BANNER);
    if (Object.keys(set).length) {
      ops.push({
        kind: 'update',
        path: `banners/${doc.id}`,
        set,
        before,
        label: 'Announcement bar',
        entity: 'cms',
        action: 'cms.updated',
      });
    }
  }

  return ops;
}

function printPlan(ops) {
  const fmt = (v) => (v && v.__absent ? '—' : JSON.stringify(serialise(v)));
  for (const op of ops) {
    if (op.kind === 'create') {
      console.log(`+ CREATE ${op.path}  ${op.label}`);
    } else {
      const changes = Object.keys(op.set).map(
        (k) => `${k}: ${fmt(op.before[k])} → ${fmt(op.set[k])}`
      );
      console.log(
        `~ UPDATE ${op.path}  ${op.label}${op.note ? `  [${op.note}]` : ''}\n    ${changes.join('\n    ')}`
      );
    }
    if (op.movement)
      console.log(
        `    ledger: adjustment ${op.movement.quantityChange > 0 ? '+' : ''}${op.movement.quantityChange}`
      );
  }
  console.log(`\n${ops.length} change(s).`);
}

async function apply(ops, backupDir) {
  if (ops.length > 160) throw new Error('Too many changes for one atomic batch.');
  const batch = db.batch();
  const stamp = FieldValue.serverTimestamp();
  const rollback = { appliedAt: new Date().toISOString(), backupDir, ops: [] };

  for (const op of ops) {
    const ref = db.doc(op.path);
    if (op.kind === 'create') {
      batch.create(ref, { ...op.create, createdAt: stamp, updatedAt: stamp });
      rollback.ops.push({ kind: 'create', path: op.path });
    } else {
      batch.update(ref, { ...op.set, updatedAt: stamp });
      rollback.ops.push({
        kind: 'update',
        path: op.path,
        before: serialise(op.before),
        after: serialise(op.set),
        movement: op.movement ?? null,
      });
    }
    if (op.movement) {
      batch.create(db.collection('inventory_movements').doc(), {
        ...op.movement,
        createdBy: ACTOR,
        occurredAt: stamp,
        createdAt: stamp,
        updatedAt: stamp,
      });
    }
    batch.create(db.collection('audit_logs').doc(), {
      action: op.movement ? 'inventory.adjusted' : op.action,
      entity: op.entity,
      entityId: op.path.split('/')[1],
      entityLabel: op.label,
      summary: `${SETUP_LABEL}: ${op.kind === 'create' ? 'created' : Object.keys(op.set).join(', ')}`,
      before: op.kind === 'create' ? null : serialise(op.before),
      after: op.kind === 'create' ? serialise(op.create) : serialise(op.set),
      actor: ACTOR,
      occurredAt: stamp,
      createdAt: stamp,
      updatedAt: stamp,
    });
  }

  const file = path.join(BACKUP_ROOT, `rollback-${now()}.json`);
  fs.writeFileSync(file, JSON.stringify(rollback, null, 2)); // written BEFORE the commit
  await batch.commit();
  fs.chmodSync(file, 0o444);
  console.log(`\n✔ Applied ${ops.length} change(s) atomically.\n  Rollback file: ${file}`);
}

function revive(value) {
  if (value && typeof value === 'object' && value.__timestamp)
    return Timestamp.fromDate(new Date(value.__timestamp));
  if (Array.isArray(value)) return value.map(revive);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, revive(v)]));
  return value;
}

async function rollback(file) {
  const plan = JSON.parse(fs.readFileSync(file, 'utf8'));
  const batch = db.batch();
  const stamp = FieldValue.serverTimestamp();
  for (const op of plan.ops) {
    const ref = db.doc(op.path);
    if (op.kind === 'create') {
      // Hidden, not deleted: orders may already reference it.
      batch.update(ref, { active: false, updatedAt: stamp });
      console.log(`~ hide ${op.path}`);
      continue;
    }
    const restore = {};
    for (const [key, value] of Object.entries(op.before)) {
      restore[key] = value && value.__absent ? FieldValue.delete() : revive(value);
    }
    if (op.movement) {
      // Ledger is append-only: reverse with a new movement, using live stock.
      const snap = await ref.get();
      const live = snap.data().stock ?? 0;
      const back = -op.movement.quantityChange;
      restore.stock = live + back;
      batch.create(db.collection('inventory_movements').doc(), {
        ...op.movement,
        quantityChange: back,
        stockAfter: live + back,
        reason: 'Rollback of pre-clearance stock count',
        notes: '',
        createdBy: ACTOR,
        occurredAt: stamp,
        createdAt: stamp,
        updatedAt: stamp,
      });
    }
    batch.update(ref, { ...restore, updatedAt: stamp });
    console.log(`~ restore ${op.path}: ${Object.keys(restore).join(', ')}`);
  }
  await batch.commit();
  console.log('\n✔ Rolled back.');
}

(async () => {
  const args = process.argv.slice(2);
  if (args[0] === '--rollback') {
    if (!args[1]) throw new Error('Usage: --rollback <rollback-file.json>');
    await backupEverything('pre-rollback');
    await rollback(args[1]);
    return;
  }
  const doApply = args.includes('--apply');
  // A dry run only reads the records it plans to change. Full backups are taken
  // before writes only: each one reads every business record, and a backup per
  // dry run used up the free plan's daily read allowance on 7 Dec 2026.
  const backupDir = doApply ? await backupEverything('pre-apply') : null;
  const ops = await buildPlan();
  console.log(doApply ? '\nApplying:\n' : '\nDRY RUN — nothing will be written:\n');
  printPlan(ops);
  if (doApply && ops.length) await apply(ops, backupDir);
  if (!doApply) console.log('\nRe-run with --apply to write these changes.');
})().catch((error) => {
  console.error(`\n✖ ${error.message}`);
  process.exit(1);
});
