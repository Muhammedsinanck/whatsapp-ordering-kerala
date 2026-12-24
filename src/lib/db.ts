import fs from 'fs';
import path from 'path';
import { Store, User } from '@/types';
import { del, list, put } from '@vercel/blob';
import { checkPassword } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { decryptVaultPayload, encryptVaultPayload, getVaultBlobPath } from '@/lib/vault';
import { BLOB_WRITE_TIMEOUT_MS, isBlobAvailable, reportBlobFailure, withBlobTimeout } from '@/lib/blob-health';
import { ensureKadalinkSchema, getSql, isPostgresAvailable } from '@/lib/postgres';

const BUNDLED_DATA_DIR = path.join(process.cwd(), 'data');
const isVercel = Boolean(process.env.VERCEL);
const DATA_DIR = process.env.KADALINK_DATA_DIR || (isVercel ? path.join('/tmp', 'kadalink-data') : BUNDLED_DATA_DIR);
const DB_FILE = path.join(DATA_DIR, 'stores.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

const LEGACY_BLOB_STORES_PATH = 'kadalink-data/stores.json';
const LEGACY_BLOB_USERS_PATH = 'kadalink-data/users.json';

const INITIAL_USERS: User[] = [
  {
    id: 'usr-ckmuhammedsinan',
    email: 'ckmuhammedsinan@gmail.com',
    name: 'Muhammed Sinan C.K.',
    phone: '918281096614',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    role: 'admin',
    createdAt: '2026-11-26T21:00:00.000Z'
  },
  {
    id: 'usr-sinan',
    email: 'sinan@gmail.com',
    name: 'Sinan C.K.',
    phone: '918281096614',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    createdAt: '2026-11-26T21:00:00.000Z'
  },
  {
    id: 'usr-anjali',
    email: 'anjali@gmail.com',
    name: 'Anjali Nair',
    phone: '919846012345',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    createdAt: '2026-11-26T21:00:00.000Z'
  },
  {
    id: 'usr-fathima',
    email: 'fathima.boutique@gmail.com',
    name: 'Fathima Raheem',
    phone: '919876543210',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    createdAt: '2026-11-26T21:00:00.000Z'
  },
  {
    id: 'usr-hashim',
    email: 'hashimck7@gmail.com',
    name: 'Hashim C.K.',
    phone: '971521194323',
    avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Hashim%20CK',
    role: 'admin',
    createdAt: '2026-11-26T21:00:00.000Z'
  }
];

const INITIAL_STORES: Store[] = [
  {
    id: 'store-sweet-tooth-bakery',
    slug: 'sweet-tooth-bakery',
    name: 'Sweet Tooth Studio',
    tagline: 'Fresh custom cakes, brownies & dessert jars baked to order',
    description: 'Handcrafted home bakery specializing in rich chocolate truffle cakes, Kerala tender coconut (Elaneer) cakes, and fudgy brownies made fresh with pure butter.',
    whatsappNumber: '918281096614',
    ownerEmail: 'ckmuhammedsinan@gmail.com',
    ownerName: 'Muhammed Sinan C.K.',
    templateId: 'bakery-fresh',
    logoUrl: '/images/demos/bakery-chocolate-cake.jpg',
    country: 'IN',
    currency: 'INR',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'demo-bake-1',
        name: 'Belgian Chocolate Truffle Cake',
        description: 'Rich 55% Belgian dark chocolate ganache layered over soft homemade cocoa sponge.',
        price: 850,
        unit: '1 Kg',
        imageUrl: '/images/demos/bakery-chocolate-cake.jpg',
        inStock: true,
        category: 'Cakes'
      },
      {
        id: 'demo-bake-2',
        name: 'Tender Coconut (Elaneer) Cake',
        description: 'Soft vanilla sponge infused with fresh tender coconut cream and toasted almond slivers.',
        price: 790,
        unit: '1 Kg',
        imageUrl: '/images/demos/bakery-elaneer-cake.jpg',
        inStock: true,
        category: 'Cakes'
      },
      {
        id: 'demo-bake-3',
        name: 'Fudgy Walnut Brownie Box',
        description: 'Six dense dark chocolate brownies topped with roasted walnuts.',
        price: 420,
        unit: 'Box of 6',
        imageUrl: '/images/demos/bakery-brownie-box.jpg',
        inStock: true,
        category: 'Brownies'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  },
  {
    id: 'store-aira-boutique',
    slug: 'aira-boutique',
    name: 'Aira Handloom Boutique',
    tagline: 'Kerala Kasavu sarees, chikankari kurtis & festive ethnic wear',
    description: 'Curated handloom sarees, pastel embroidered kurtis, and festive ethnic collections shipped across India and the Gulf.',
    whatsappNumber: '918281096614',
    ownerEmail: 'ckmuhammedsinan@gmail.com',
    ownerName: 'Muhammed Sinan C.K.',
    templateId: 'boutique-elegance',
    logoUrl: '/images/demos/dress-kasavu-saree.jpg',
    country: 'IN',
    currency: 'INR',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'demo-dress-1',
        name: 'Kerala Kasavu Handloom Saree',
        description: 'Pure handwoven ivory cotton Kasavu saree finished with classic gold zari border.',
        price: 2450,
        unit: 'With Blouse',
        imageUrl: '/images/demos/dress-kasavu-saree.jpg',
        inStock: true,
        category: 'Sarees'
      },
      {
        id: 'demo-dress-2',
        name: 'Rose Chikankari Cotton Kurti',
        description: 'Breathable soft cotton dusty-rose kurti featuring delicate hand-stitched chikankari.',
        price: 1190,
        unit: 'M / L / XL',
        imageUrl: '/images/demos/dress-chikankari-kurti.jpg',
        inStock: true,
        category: 'Kurtis'
      },
      {
        id: 'demo-dress-3',
        name: 'Champagne Silk Dupatta Set',
        description: 'Festive champagne silk kurta pair matched with sheer floral-embroidered organza dupatta.',
        price: 1650,
        unit: 'Free Size',
        imageUrl: '/images/demos/dress-silk-dupatta.jpg',
        inStock: true,
        category: 'Festive Sets'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  },
  {
    id: 'store-canvas-backwaters',
    slug: 'canvas-backwaters',
    name: 'Canvas & Backwaters Art',
    tagline: 'Original Kerala backwater paintings, Kathakali portraits & watercolors',
    description: 'Independent painting studio offering handpainted framed acrylic canvases, Kathakali portraits, and bespoke watercolor artwork.',
    whatsappNumber: '918281096614',
    ownerEmail: 'ckmuhammedsinan@gmail.com',
    ownerName: 'Muhammed Sinan C.K.',
    templateId: 'artisan-gallery',
    logoUrl: '/images/demos/craft-kerala-painting.jpg',
    country: 'IN',
    currency: 'INR',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'demo-paint-1',
        name: 'Kerala Backwaters Acrylic Painting',
        description: 'Original handpainted acrylic canvas framed in natural teak wood.',
        price: 1850,
        unit: '16 × 20 in',
        imageUrl: '/images/demos/craft-kerala-painting.jpg',
        inStock: true,
        category: 'Paintings'
      },
      {
        id: 'demo-paint-2',
        name: 'Kathakali Classical Canvas Art',
        description: 'Vibrant handpainted Kerala Kathakali portrait on stretched gallery canvas.',
        price: 2200,
        unit: '18 × 24 in',
        imageUrl: '/images/demos/painting-kathakali-canvas.jpg',
        inStock: true,
        category: 'Paintings'
      },
      {
        id: 'demo-paint-3',
        name: 'Custom Pastel Watercolor Painting',
        description: 'Hand-painted textured cotton sheet watercolor art made to order.',
        price: 1490,
        unit: 'A3 Sheet',
        imageUrl: '/images/demos/painting-watercolor-floral.jpg',
        inStock: true,
        category: 'Watercolors'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  },
  {
    id: 'store-hands-loom-crafts',
    slug: 'hands-loom-crafts',
    name: 'Hands & Loom Crafts',
    tagline: 'Hand-knotted macramé, painted terracotta & woven home baskets',
    description: 'Sustainable handcrafted home decor: natural cotton macramé hangings, painted terracotta planters, and handwoven baskets.',
    whatsappNumber: '918281096614',
    ownerEmail: 'ckmuhammedsinan@gmail.com',
    ownerName: 'Muhammed Sinan C.K.',
    templateId: 'modern-minimal',
    logoUrl: '/images/demos/craft-macrame-wall.jpg',
    country: 'IN',
    currency: 'INR',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'demo-craft-1',
        name: 'Handmade Cotton Macramé Hanging',
        description: 'Hand-knotted 100% natural cotton wall decor piece mounted on driftwood.',
        price: 690,
        unit: '1 Piece',
        imageUrl: '/images/demos/craft-macrame-wall.jpg',
        inStock: true,
        category: 'Wall Decor'
      },
      {
        id: 'demo-craft-2',
        name: 'Handpainted Terracotta Planters',
        description: 'Set of two geometric handpainted indoor ceramic desk pots with drainage.',
        price: 480,
        unit: 'Set of 2',
        imageUrl: '/images/demos/craft-terracotta-planter.jpg',
        inStock: true,
        category: 'Planters'
      },
      {
        id: 'demo-craft-3',
        name: 'Handwoven Seagrass Basket',
        description: 'Multi-purpose sturdy woven storage basket crafted by local artisans.',
        price: 750,
        unit: 'Medium',
        imageUrl: '/images/demos/craft-woven-basket.jpg',
        inStock: true,
        category: 'Baskets'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  },
  {
    id: 'store-zari-handmade-jewels',
    slug: 'zari-handmade-jewels',
    name: 'Zari Handmade Jewels',
    tagline: 'Handmade pearl bridal necklaces, stone drops & minimalist daily jewellery',
    description: 'Boutique handmade festive and everyday jewellery crafted with pearls, emerald-cut stones, and anti-tarnish brass findings.',
    whatsappNumber: '918281096614',
    ownerEmail: 'ckmuhammedsinan@gmail.com',
    ownerName: 'Muhammed Sinan C.K.',
    templateId: 'jewel-luxe',
    logoUrl: '/images/demos/jewel-bridal-bangles.jpg',
    country: 'IN',
    currency: 'INR',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'demo-jewel-1',
        name: 'Festive Gold & Pearl Bridal Necklace Set',
        description: 'Handcrafted festive pearl-drop bridal necklace paired with matching jhumka earrings.',
        price: 1890,
        unit: 'Bridal Set',
        imageUrl: '/images/demos/jewel-bridal-bangles.jpg',
        inStock: true,
        category: 'Sets'
      },
      {
        id: 'demo-jewel-2',
        name: 'Emerald Stone Gold Drop Earrings',
        description: 'Faceted emerald-green teardrop earrings set in gold-toned halo frames.',
        price: 650,
        unit: '1 Pair',
        imageUrl: '/images/demos/jewel-gold-set.jpg',
        inStock: true,
        category: 'Earrings'
      },
      {
        id: 'demo-jewel-3',
        name: 'Layered Pendant & Rose Cuff Set',
        description: 'Minimalist daily-wear layered crystal pendant necklace with matching rose-gold bracelet cuff.',
        price: 890,
        unit: '3-Piece Set',
        imageUrl: '/images/demos/jewel-gold-earrings.jpg',
        inStock: true,
        category: 'Daily Wear'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  },
  {
    id: 'store-malabar-heritage-kitchen',
    slug: 'malabar-heritage-kitchen',
    name: 'Malabar Heritage Kitchen',
    tagline: 'Authentic homemade pickles, coconut oil banana chips & whole spices',
    description: 'Small-batch homemade Malabar pickles, crispy Nendran chips fried in pure coconut oil, and farm-fresh Kerala spices.',
    whatsappNumber: '918281096614',
    ownerEmail: 'ckmuhammedsinan@gmail.com',
    ownerName: 'Muhammed Sinan C.K.',
    templateId: 'kerala-heritage',
    logoUrl: '/images/demos/food-mango-pickle.jpg',
    country: 'IN',
    currency: 'INR',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'demo-food-1',
        name: "Grandma's Cut Mango Pickle",
        description: 'Traditional tender green mango pickled in gingelly oil and roasted Malabar spices.',
        price: 220,
        unit: '500 gm',
        imageUrl: '/images/demos/food-mango-pickle.jpg',
        inStock: true,
        category: 'Pickles'
      },
      {
        id: 'demo-food-2',
        name: 'Coconut Oil Nendran Banana Chips',
        description: 'Thinly sliced crisp Kerala Nendran banana chips fried fresh in pure coconut oil.',
        price: 190,
        unit: '500 gm',
        imageUrl: '/images/demos/food-banana-chips.jpg',
        inStock: true,
        category: 'Snacks'
      },
      {
        id: 'demo-food-3',
        name: 'Malabar Cardamom & Spice Pack',
        description: 'Whole green Idukki cardamom, cinnamon bark, and freshly ground Kerala garam masala.',
        price: 320,
        unit: '250 gm',
        imageUrl: '/images/demos/food-garam-masala.jpg',
        inStock: true,
        category: 'Spices'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  },
  {
    id: 'store-jumping-cliff',
    slug: 'jumping-cliff',
    name: 'Jumping Cliff',
    tagline: 'Lightweight Slings, Totes & Crossbody Bags Designed for Everyday Movement',
    description: 'Minimalist water-resistant totes, everyday slings, and travel crossbody bags with instant WhatsApp ordering.',
    whatsappNumber: '918281096614',
    ownerEmail: 'hashimck7@gmail.com',
    ownerName: 'Hashim C.K.',
    ownerAvatar: '/images/jumping-cliff/brand-logo.jpg',
    templateId: 'modern-minimal',
    logoUrl: '/images/jumping-cliff/brand-logo.jpg',
    bannerUrl: '/images/jumping-cliff/hero-banner.jpg',
    country: 'AE',
    currency: 'AED',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'prod-jc-1',
        name: 'Stride Tote Bag',
        description: 'Premium lightweight Stride Tote Bag designed for everyday movement. Water-resistant, durable, and stylish.',
        price: 179,
        unit: '1 Unit',
        imageUrl: '/images/jumping-cliff/stride-tote-bag-1.jpg',
        inStock: true,
        category: 'Totes'
      },
      {
        id: 'prod-jc-2',
        name: 'Chroma Carry Tote Bag',
        description: 'Lightweight Chroma Carry Tote Bag with everyday compartments and durable weave.',
        price: 169,
        unit: '1 Unit',
        imageUrl: '/images/jumping-cliff/chroma-carry-tote-bag-3.jpg',
        inStock: true,
        category: 'Totes'
      },
      {
        id: 'prod-jc-3',
        name: 'Bold Bloom Sling Bag',
        description: 'Compact hands-free Bold Bloom Sling Bag crafted for daily errands and travel.',
        price: 129,
        unit: '1 Unit',
        imageUrl: '/images/jumping-cliff/bold-bloom-sling-bag-7.jpg',
        inStock: true,
        category: 'Slings'
      },
      {
        id: 'prod-jc-4',
        name: 'Go Pop Sling Bag',
        description: 'Playful compact sling bag with quick-access front pocket.',
        price: 149,
        unit: '1 Unit',
        imageUrl: '/images/jumping-cliff/go-pop-sling-bag-17.png',
        inStock: true,
        category: 'Slings'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  },
  {
    id: 'store-aura-botanica',
    slug: 'aura-botanica',
    name: 'Aura Botanica',
    tagline: 'Small-batch botanical serums, clay masks & cold-pressed soaps',
    description: 'Clean botanical skincare crafted in small batches with pure plant extracts, natural clays, and essential oils.',
    whatsappNumber: '918281096614',
    ownerEmail: 'ckmuhammedsinan@gmail.com',
    ownerName: 'Muhammed Sinan C.K.',
    ownerAvatar: '/images/demos/skin-vetiver-serum.jpg',
    templateId: 'boutique-elegance',
    logoUrl: '/images/demos/skin-vetiver-serum.jpg',
    bannerUrl: '/images/demos/skin-clay-mask.jpg',
    country: 'IN',
    currency: 'INR',
    locale: 'en',
    deliverySettings: {
      method: 'both',
      feeMode: 'chat',
      flatFee: 0,
      freeAboveThreshold: 0,
      paymentMethods: ['chat']
    },
    products: [
      {
        id: 'prod-aura-1',
        name: 'Sandalwood & Vetiver Glow Elixir',
        description: 'Lightweight botanical facial oil infused with pure vetiver roots and warm sandalwood.',
        price: 540,
        unit: '30 ml',
        imageUrl: '/images/demos/skin-vetiver-serum.jpg',
        inStock: true,
        category: 'Face Care'
      },
      {
        id: 'prod-aura-2',
        name: 'Aloe & Green Tea Gel Moisturizer',
        description: 'Oil-free cooling gel packed with organic aloe leaf juice and calming green tea.',
        price: 380,
        unit: '100 gm',
        imageUrl: '/images/demos/skin-aloe-gel.jpg',
        inStock: true,
        category: 'Daily Hydration'
      },
      {
        id: 'prod-aura-3',
        name: 'Pink Kaolin Floral Clay Mask',
        description: 'Gentle detox clay mask with chamomile and pink kaolin for soft, refreshed skin.',
        price: 420,
        unit: '80 gm',
        imageUrl: '/images/demos/skin-clay-mask.jpg',
        inStock: true,
        category: 'Masks'
      },
      {
        id: 'prod-aura-4',
        name: 'Neem & Lavender Herbal Soap Bar',
        description: 'Cold-pressed bathing bar blended with soothing lavender and pure botanical oils.',
        price: 210,
        unit: '120 gm',
        imageUrl: '/images/demos/skin-herbal-soap.jpg',
        inStock: true,
        category: 'Bath & Body'
      }
    ],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  }
];

// In-memory cache for fast response times
let memoryStores: Store[] | null = null;
let memoryUsers: User[] | null = null;
let lastStoresSync = 0;
let lastUsersSync = 0;
const CACHE_TTL_MS = 3000; // 3 seconds TTL before re-checking cloud

function hasBlobToken(): boolean {
  return isBlobAvailable();
}

function ensureLocalDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    } catch (err) {
      console.warn('Could not create DATA_DIR:', err);
    }
  }
}

function readLocalStores(): Store[] {
  ensureLocalDir();
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      return JSON.parse(data) as Store[];
    }
    const bundledStoresFile = path.join(BUNDLED_DATA_DIR, 'stores.json');
    if (fs.existsSync(bundledStoresFile)) {
      const bundled = fs.readFileSync(bundledStoresFile, 'utf8');
      fs.writeFileSync(DB_FILE, bundled, 'utf8');
      return JSON.parse(bundled) as Store[];
    }
  } catch (err) {
    console.error('Error reading local stores:', err);
  }
  return INITIAL_STORES;
}

function writeLocalStores(stores: Store[]): void {
  ensureLocalDir();
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(stores, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write local DB_FILE:', err);
  }
}

function readLocalUsers(): User[] {
  ensureLocalDir();
  try {
    if (fs.existsSync(USERS_FILE)) {
      const data = fs.readFileSync(USERS_FILE, 'utf8');
      return JSON.parse(data) as User[];
    }
    const bundledUsersFile = path.join(BUNDLED_DATA_DIR, 'users.json');
    if (fs.existsSync(bundledUsersFile)) {
      const bundled = fs.readFileSync(bundledUsersFile, 'utf8');
      fs.writeFileSync(USERS_FILE, bundled, 'utf8');
      return JSON.parse(bundled) as User[];
    }
  } catch (err) {
    console.error('Error reading local users:', err);
  }
  return INITIAL_USERS;
}

function writeLocalUsers(users: User[]): void {
  ensureLocalDir();
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write local USERS_FILE:', err);
  }
}

// -------------------------------------------------------------
// ENCRYPTED BLOB VAULT HELPERS
// -------------------------------------------------------------

const legacyCleaned = new Set<string>();
const AURA_BOTANICA_DEFAULT = INITIAL_STORES.find((s) => s.slug === 'aura-botanica');

function sanitizeLoadedStores(stores: Store[]): { items: Store[]; mutated: boolean } {
  let mutated = false;
  const items = stores.map((store) => {
    if (
      (store.id === 'store-flawless-organics' || store.slug === 'flawless-organics') &&
      AURA_BOTANICA_DEFAULT
    ) {
      mutated = true;
      return AURA_BOTANICA_DEFAULT;
    }
    return store;
  });
  return { items, mutated };
}

function sanitizeLoadedUsers(users: User[]): { users: User[]; mutated: boolean } {
  let mutated = false;
  const cleaned = users.map((u) => {
    let next = u;
    if (isAdminEmail(u.email) && u.role !== 'admin') {
      mutated = true;
      next = { ...next, role: 'admin' };
    }
    if (typeof next.password !== 'string') return next;
    const isWeak =
      !next.password.startsWith('scrypt:') ||
      checkPassword('password123', next.password) ||
      checkPassword('secretpassword', next.password);
    if (isWeak) {
      mutated = true;
      const { password: _removed, ...rest } = next;
      return rest;
    }
    return next;
  });
  return { users: cleaned, mutated };
}

async function cleanupLegacyPublicBlob(legacyPath: string): Promise<void> {
  if (legacyCleaned.has(legacyPath)) return;
  try {
    const { blobs } = await list({ prefix: legacyPath });
    const legacyBlobs = blobs.filter((b) => b.pathname === legacyPath);
    if (legacyBlobs.length > 0) {
      await del(legacyBlobs.map((b) => b.url));
    }
    legacyCleaned.add(legacyPath);
  } catch (err) {
    console.warn(`Could not delete legacy public blob (${legacyPath}):`, err);
  }
}

async function writeEncryptedBlob<T>(dataset: 'stores' | 'users', payload: T): Promise<void> {
  const vaultPath = getVaultBlobPath(dataset);
  await put(vaultPath, encryptVaultPayload(payload), {
    access: 'public',
    contentType: 'application/octet-stream',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}

/** Public blob URLs sit behind a CDN; a unique query string guarantees we read the newest overwrite. */
function freshBlobUrl(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`;
}

async function readOrMigrateBlobDataset<T>(options: {
  dataset: 'stores' | 'users';
  legacyPath: string;
  readLocal: () => T[];
  writeLocal: (items: T[]) => void;
  sanitize?: (items: T[]) => { items: T[]; mutated: boolean };
}): Promise<T[]> {
  const { dataset, legacyPath, readLocal, writeLocal, sanitize } = options;
  const vaultPath = getVaultBlobPath(dataset);

  // 1. Prefer encrypted vault blob
  const { blobs: vaultBlobs } = await list({ prefix: vaultPath });
  const encryptedBlob = vaultBlobs.find((b) => b.pathname === vaultPath);
  if (encryptedBlob) {
    const res = await fetch(freshBlobUrl(encryptedBlob.url), { cache: 'no-store' });
    if (res.ok) {
      const decrypted = decryptVaultPayload<T[]>(await res.text());
      if (Array.isArray(decrypted) && decrypted.length > 0) {
        const sanitized = sanitize ? sanitize(decrypted) : { items: decrypted, mutated: false };
        if (sanitized.mutated) {
          await writeEncryptedBlob(dataset, sanitized.items);
        }
        writeLocal(sanitized.items);
        await cleanupLegacyPublicBlob(legacyPath);
        return sanitized.items;
      }
    }
  }

  // 2. One-time migration from legacy plaintext public blob -> encrypted vault + delete plaintext
  const { blobs: legacyBlobs } = await list({ prefix: legacyPath });
  const legacyBlob = legacyBlobs.find((b) => b.pathname === legacyPath);
  if (legacyBlob) {
    const res = await fetch(freshBlobUrl(legacyBlob.url), { cache: 'no-store' });
    if (res.ok) {
      const legacyItems = (await res.json()) as T[];
      if (Array.isArray(legacyItems) && legacyItems.length > 0) {
        const sanitized = sanitize ? sanitize(legacyItems) : { items: legacyItems, mutated: false };
        await writeEncryptedBlob(dataset, sanitized.items);
        writeLocal(sanitized.items);
        await cleanupLegacyPublicBlob(legacyPath);
        return sanitized.items;
      }
    }
  }

  // 3. Seed encrypted vault from local data
  const initialRaw = readLocal();
  const initial = sanitize ? sanitize(initialRaw).items : initialRaw;
  await writeEncryptedBlob(dataset, initial);
  writeLocal(initial);
  return initial;
}

// -------------------------------------------------------------
// NEON POSTGRES PERSISTENCE HELPERS (PRIMARY IN PRODUCTION)
// -------------------------------------------------------------

let pgStoresSeeded = false;
let pgUsersSeeded = false;

async function ensurePgStoresSeeded(): Promise<void> {
  await ensureKadalinkSchema();
  if (pgStoresSeeded) return;
  const sql = await getSql();
  const countRows = await sql('SELECT COUNT(*)::int AS count FROM kadalink_stores');
  const count = Number(countRows[0]?.count || 0);
  if (count === 0) {
    const initial = sanitizeLoadedStores(readLocalStores()).items;
    for (const store of initial) {
      await sql(
        `INSERT INTO kadalink_stores (id, slug, owner_email, closed, payload, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)
         ON CONFLICT (id) DO NOTHING`,
        [
          store.id,
          store.slug,
          store.ownerEmail.toLowerCase(),
          Boolean(store.closed),
          JSON.stringify(store),
          store.updatedAt || store.createdAt || new Date().toISOString()
        ]
      );
    }
  }
  pgStoresSeeded = true;
}

async function ensurePgUsersSeeded(): Promise<void> {
  await ensureKadalinkSchema();
  if (pgUsersSeeded) return;
  const sql = await getSql();
  const countRows = await sql('SELECT COUNT(*)::int AS count FROM kadalink_users');
  const count = Number(countRows[0]?.count || 0);
  if (count === 0) {
    const initial = sanitizeLoadedUsers(readLocalUsers()).users;
    for (const user of initial) {
      await sql(
        `INSERT INTO kadalink_users (id, email, payload, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (email) DO NOTHING`,
        [user.id, user.email.toLowerCase(), JSON.stringify(user)]
      );
    }
  }
  pgUsersSeeded = true;
}

function parseRowPayload<T>(row: Record<string, unknown> | undefined): T | null {
  if (!row || row.payload === undefined || row.payload === null) return null;
  if (typeof row.payload === 'string') {
    try {
      return JSON.parse(row.payload) as T;
    } catch {
      return null;
    }
  }
  return row.payload as T;
}

// -------------------------------------------------------------
// STORES PERSISTENCE API
// -------------------------------------------------------------

const RECENT_WRITE_WINDOW_MS = 5 * 60 * 1000;

/**
 * Blob reads can briefly lag behind writes (CDN / multi-instance). Merge by id and keep the newest copy so a
 * just-created or just-edited store never "disappears" for a few seconds.
 */
function mergeFreshestStores(cloud: Store[], local: Store[] | null): Store[] {
  if (!local || local.length === 0) return cloud;
  const now = Date.now();
  const byId = new Map(cloud.map((s) => [s.id, s]));
  for (const candidate of local) {
    const existing = byId.get(candidate.id);
    if (!existing) {
      const age = now - Date.parse(candidate.updatedAt || candidate.createdAt || '');
      if (Number.isFinite(age) && age >= 0 && age < RECENT_WRITE_WINDOW_MS) byId.set(candidate.id, candidate);
    } else if (Date.parse(candidate.updatedAt || '') > Date.parse(existing.updatedAt || '')) {
      byId.set(candidate.id, candidate);
    }
  }
  const mergedIds = new Set<string>();
  const ordered: Store[] = [];
  for (const s of [...local, ...cloud]) {
    const winner = byId.get(s.id);
    if (winner && !mergedIds.has(s.id)) {
      mergedIds.add(s.id);
      ordered.push(winner);
    }
  }
  return ordered;
}

export async function getAllStores(): Promise<Store[]> {
  if (isPostgresAvailable()) {
    await ensurePgStoresSeeded();
    const sql = await getSql();
    const rows = await sql('SELECT payload FROM kadalink_stores ORDER BY updated_at DESC');
    const items = rows.map((r) => parseRowPayload<Store>(r)).filter((s): s is Store => s !== null);
    return sanitizeLoadedStores(items).items;
  }

  const now = Date.now();
  if (memoryStores && now - lastStoresSync < CACHE_TTL_MS) {
    return memoryStores;
  }

  if (hasBlobToken()) {
    try {
      const cloudStores = await withBlobTimeout(
        readOrMigrateBlobDataset<Store>({
          dataset: 'stores',
          legacyPath: LEGACY_BLOB_STORES_PATH,
          readLocal: readLocalStores,
          writeLocal: writeLocalStores,
          sanitize: sanitizeLoadedStores,
        }),
        'stores read'
      );
      const merged = mergeFreshestStores(cloudStores, memoryStores);
      memoryStores = merged;
      lastStoresSync = now;
      return merged;
    } catch (err) {
      reportBlobFailure('stores read', err);
    }
  }

  const local = readLocalStores();
  memoryStores = local;
  lastStoresSync = now;
  return local;
}

export async function getStoreBySlug(slug: string): Promise<Store | null> {
  const normalized = slug.trim().toLowerCase();
  if (isPostgresAvailable()) {
    await ensurePgStoresSeeded();
    const sql = await getSql();
    const rows = await sql(
      'SELECT payload FROM kadalink_stores WHERE LOWER(slug) = $1 LIMIT 1',
      [normalized]
    );
    const store = parseRowPayload<Store>(rows[0]);
    return store ? sanitizeLoadedStores([store]).items[0] : null;
  }

  const stores = await getAllStores();
  return stores.find((s) => s.slug.toLowerCase() === normalized) || null;
}

export async function getStoresByOwner(email: string): Promise<Store[]> {
  const normalized = email.trim().toLowerCase();
  if (isPostgresAvailable()) {
    await ensurePgStoresSeeded();
    const sql = await getSql();
    const rows = await sql(
      'SELECT payload FROM kadalink_stores WHERE closed = FALSE AND LOWER(owner_email) = $1 ORDER BY updated_at DESC',
      [normalized]
    );
    const items = rows.map((r) => parseRowPayload<Store>(r)).filter((s): s is Store => s !== null);
    return sanitizeLoadedStores(items).items;
  }

  const stores = await getAllStores();
  return stores.filter((s) => !s.closed && s.ownerEmail.toLowerCase() === normalized);
}

export async function saveStore(store: Store): Promise<Store> {
  const nowIso = new Date().toISOString();
  if (isPostgresAvailable()) {
    await ensurePgStoresSeeded();
    const sql = await getSql();
    const savedStore: Store = {
      ...store,
      createdAt: store.createdAt || nowIso,
      updatedAt: nowIso
    };
    await sql(
      `INSERT INTO kadalink_stores (id, slug, owner_email, closed, payload, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)
       ON CONFLICT (id) DO UPDATE SET
         slug = EXCLUDED.slug,
         owner_email = EXCLUDED.owner_email,
         closed = EXCLUDED.closed,
         payload = EXCLUDED.payload,
         updated_at = EXCLUDED.updated_at`,
      [
        savedStore.id,
        savedStore.slug,
        savedStore.ownerEmail.toLowerCase(),
        Boolean(savedStore.closed),
        JSON.stringify(savedStore),
        nowIso
      ]
    );
    return savedStore;
  }

  if (isVercel && !process.env.KADALINK_DATA_DIR && !hasBlobToken()) {
    throw new Error('Cloud storage is unavailable on Vercel; store changes could not be saved.');
  }

  const stores = await getAllStores();
  const index = stores.findIndex(
    (s) => s.id === store.id
  );

  let updatedStores: Store[];
  let savedStore: Store;

  if (index >= 0) {
    savedStore = {
      ...store,
      updatedAt: nowIso,
    };
    updatedStores = [...stores];
    updatedStores[index] = savedStore;
  } else {
    savedStore = {
      ...store,
      createdAt: store.createdAt || nowIso,
      updatedAt: nowIso,
    };
    updatedStores = [savedStore, ...stores];
  }

  // Update memory
  memoryStores = updatedStores;
  lastStoresSync = Date.now();

  // Update local file
  writeLocalStores(updatedStores);

  // Update encrypted Vercel Blob vault
  if (hasBlobToken()) {
    try {
      await withBlobTimeout(writeEncryptedBlob('stores', updatedStores), 'stores write', BLOB_WRITE_TIMEOUT_MS);
      void cleanupLegacyPublicBlob(LEGACY_BLOB_STORES_PATH);
    } catch (err) {
      reportBlobFailure('stores write', err);
    }
  }

  return savedStore;
}

export async function deleteStore(id: string): Promise<boolean> {
  if (isPostgresAvailable()) {
    await ensurePgStoresSeeded();
    const sql = await getSql();
    const rows = await sql(
      'SELECT payload FROM kadalink_stores WHERE id = $1 AND closed = FALSE LIMIT 1',
      [id]
    );
    const store = parseRowPayload<Store>(rows[0]);
    if (!store) return false;
    await saveStore({ ...store, closed: true });
    return true;
  }

  const stores = await getAllStores();
  const store = stores.find((candidate) => candidate.id === id && !candidate.closed);
  if (!store) return false;
  await saveStore({ ...store, closed: true });

  return true;
}

// -------------------------------------------------------------
// USERS PERSISTENCE API
// -------------------------------------------------------------

export async function getAllUsers(): Promise<User[]> {
  if (isPostgresAvailable()) {
    await ensurePgUsersSeeded();
    const sql = await getSql();
    const rows = await sql('SELECT payload FROM kadalink_users ORDER BY updated_at DESC');
    const items = rows.map((r) => parseRowPayload<User>(r)).filter((u): u is User => u !== null);
    return sanitizeLoadedUsers(items).users;
  }

  const now = Date.now();
  if (memoryUsers && now - lastUsersSync < CACHE_TTL_MS) {
    return memoryUsers;
  }

  if (hasBlobToken()) {
    try {
      const cloudUsers = await withBlobTimeout(
        readOrMigrateBlobDataset<User>({
          dataset: 'users',
          legacyPath: LEGACY_BLOB_USERS_PATH,
          readLocal: readLocalUsers,
          writeLocal: writeLocalUsers,
          sanitize: (items) => {
            const res = sanitizeLoadedUsers(items);
            return { items: res.users, mutated: res.mutated };
          },
        }),
        'users read'
      );
      memoryUsers = cloudUsers;
      lastUsersSync = now;
      return cloudUsers;
    } catch (err) {
      reportBlobFailure('users read', err);
    }
  }

  const sanitized = sanitizeLoadedUsers(readLocalUsers());
  if (sanitized.mutated) {
    writeLocalUsers(sanitized.users);
  }
  memoryUsers = sanitized.users;
  lastUsersSync = now;
  return sanitized.users;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const normalized = email.trim().toLowerCase();
  if (isPostgresAvailable()) {
    await ensurePgUsersSeeded();
    const sql = await getSql();
    const rows = await sql(
      'SELECT payload FROM kadalink_users WHERE LOWER(email) = $1 LIMIT 1',
      [normalized]
    );
    const user = parseRowPayload<User>(rows[0]);
    return user ? sanitizeLoadedUsers([user]).users[0] : null;
  }

  const users = await getAllUsers();
  return users.find((u) => u.email.toLowerCase() === normalized) || null;
}

export async function getUserById(id: string): Promise<User | null> {
  if (isPostgresAvailable()) {
    await ensurePgUsersSeeded();
    const sql = await getSql();
    const rows = await sql(
      'SELECT payload FROM kadalink_users WHERE id = $1 LIMIT 1',
      [id]
    );
    const user = parseRowPayload<User>(rows[0]);
    return user ? sanitizeLoadedUsers([user]).users[0] : null;
  }

  const users = await getAllUsers();
  return users.find((u) => u.id === id) || null;
}

export async function saveUser(user: User): Promise<User> {
  if (isPostgresAvailable()) {
    await ensurePgUsersSeeded();
    const sql = await getSql();
    const existingRows = await sql(
      'SELECT payload FROM kadalink_users WHERE id = $1 OR LOWER(email) = $2 LIMIT 1',
      [user.id, user.email.toLowerCase()]
    );
    const existing = parseRowPayload<User>(existingRows[0]);
    const nextUser: User = existing ? { ...existing, ...user } : { ...user };
    if ('onboardingDraft' in user && !user.onboardingDraft) {
      delete nextUser.onboardingDraft;
    }
    if (isAdminEmail(nextUser.email) && nextUser.role !== 'admin') {
      nextUser.role = 'admin';
    }
    await sql(
      `INSERT INTO kadalink_users (id, email, payload, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (email) DO UPDATE SET
         id = EXCLUDED.id,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [nextUser.id, nextUser.email.toLowerCase(), JSON.stringify(nextUser)]
    );
    return user;
  }

  if (isVercel && !process.env.KADALINK_DATA_DIR && !hasBlobToken()) {
    throw new Error('Cloud storage is unavailable on Vercel; account changes could not be saved.');
  }

  const users = await getAllUsers();
  const index = users.findIndex(
    (u) => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase()
  );

  const nextUser: User = index >= 0 ? { ...users[index], ...user } : { ...user };
  if ('onboardingDraft' in user && !user.onboardingDraft) {
    delete nextUser.onboardingDraft;
  }

  let updatedUsers: User[];
  if (index >= 0) {
    updatedUsers = [...users];
    updatedUsers[index] = nextUser;
  } else {
    updatedUsers = [...users, nextUser];
  }

  // Update memory
  memoryUsers = updatedUsers;
  lastUsersSync = Date.now();

  // Update local file
  writeLocalUsers(updatedUsers);

  // Update encrypted Vercel Blob vault
  if (hasBlobToken()) {
    try {
      await withBlobTimeout(writeEncryptedBlob('users', updatedUsers), 'users write', BLOB_WRITE_TIMEOUT_MS);
      void cleanupLegacyPublicBlob(LEGACY_BLOB_USERS_PATH);
    } catch (err) {
      reportBlobFailure('users write', err);
    }
  }

  return user;
}

export async function deleteUser(id: string): Promise<boolean> {
  if (isPostgresAvailable()) {
    await ensurePgUsersSeeded();
    const sql = await getSql();
    const rows = await sql(
      'DELETE FROM kadalink_users WHERE id = $1 RETURNING id',
      [id]
    );
    return rows.length > 0;
  }

  const users = await getAllUsers();
  const filtered = users.filter((u) => u.id !== id);

  if (filtered.length === users.length) {
    return false;
  }

  memoryUsers = filtered;
  lastUsersSync = Date.now();

  writeLocalUsers(filtered);

  if (hasBlobToken()) {
    try {
      await withBlobTimeout(writeEncryptedBlob('users', filtered), 'user delete write', BLOB_WRITE_TIMEOUT_MS);
      void cleanupLegacyPublicBlob(LEGACY_BLOB_USERS_PATH);
    } catch (err) {
      reportBlobFailure('user delete write', err);
    }
  }

  return true;
}

// Serialize store writes within the local server so link checks and saves are one operation.
let storeWrite = Promise.resolve();

export function withStoreWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = storeWrite.then(operation);
  storeWrite = result.then(() => undefined, () => undefined);
  return result;
}
