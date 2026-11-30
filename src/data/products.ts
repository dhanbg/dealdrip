import meta from './model-meta.json';
import type { DbProductWithVariants } from '@/db/queries/catalog';

export type Category = 'sound' | 'play' | 'everyday';

export type Theme = {
  /** Full-bleed background colour for the product's world. */
  bg: string;
  /** Slightly deeper tone used for oversized background type. */
  deep: string;
  /** Foreground text colour that reads on `bg`. */
  fg: string;
  dark: boolean;
};

/** Hotspot anchor: a named anchor baked into model-meta.json, or a position as fractions of the bounding box (-0.5..0.5). */
export type Hotspot = {
  id: string;
  label: string;
  text: string;
  anchor: string | [number, number, number];
};

export type ModelBounds = {
  min: number[];
  max: number[];
  anchors: Record<string, number[]>;
};

export type ProductVariantOption = {
  id: string;
  name: string;
  color: string;
  stock: number;
  price: number;
  image?: string;
};

export type Product = {
  /** Database product ID (matches src/db/schema/catalog.ts & checkout). */
  dbId: string;
  /** Storefront URL/deep-link slug. */
  slug: string;
  name: string;
  variant: string;
  family?: string;
  category: Category;
  kind: string;
  price: number;
  compareAt: number;
  rating: number;
  reviews: number;
  stock: number;
  badge?: string;
  tagline: string;
  description: string;
  features: string[];
  specs: [string, string][];
  inBox: string[];
  hotspots: Hotspot[];
  model: string;
  image: string;
  bounds: ModelBounds;
  theme: Theme;
  /** 3D presentation: base rotation (radians), scale multiplier, idle motion. */
  view: {
    rotation: [number, number, number];
    scale: number;
    motion: 'spin' | 'sway';
    lift?: number;
  };
  variants?: ProductVariantOption[];
  defaultVariant?: string;
};

const bounds = meta as Record<string, ModelBounds>;

const light = (bg: string, deep: string): Theme => ({
  bg,
  deep,
  fg: '#0f0f10',
  dark: false,
});
const dark = (bg: string, deep: string): Theme => ({
  bg,
  deep,
  fg: '#f4f1ea',
  dark: true,
});

export const products: Product[] = [
  {
    dbId: 'scarlett4',
    slug: 'scarlett-solo-4th-gen',
    name: 'Scarlett Solo',
    variant: '4th Gen',
    family: 'scarlett',
    category: 'sound',
    kind: 'USB audio interface',
    price: 28000,
    compareAt: 33500,
    rating: 4.9,
    reviews: 2184,
    stock: 9,
    badge: 'New gen',
    tagline: 'Studio in a box.',
    description:
      'The fourth-gen Solo packs a studio-grade mic preamp, a hi-Z instrument input and Air mode into an aluminium shell that sits right next to your laptop. Plug in over USB-C and record in minutes.',
    features: [
      'Studio-grade mic preamp with Air mode',
      'Gain halos glow green, then amber as you set levels',
      '24-bit / 192kHz conversion',
      'USB-C bus-powered, no adapter needed',
    ],
    specs: [
      ['Inputs', '1 × XLR mic, 1 × ¼" line / instrument'],
      ['Outputs', '2 × ¼" balanced, 1 × headphone'],
      ['Resolution', '24-bit / 192kHz'],
      ['Connection', 'USB-C, bus-powered'],
      ['Size', '143 × 96 × 47 mm'],
    ],
    inBox: [
      'Scarlett Solo 4th Gen',
      'USB-C to USB-C cable',
      'USB-A adapter & guide',
    ],
    hotspots: [
      {
        id: 'gain1',
        label: 'Gain halo',
        text: 'Glows green when you hit the sweet spot, amber before you clip.',
        anchor: 'gain1',
      },
      {
        id: 'air',
        label: 'Air mode',
        text: 'Presence and Harmonic Drive for brighter, more open vocals.',
        anchor: 'air',
      },
      {
        id: 'output',
        label: 'Monitor knob',
        text: 'A big, smooth dial for your speakers.',
        anchor: 'output',
      },
      {
        id: 'headphone',
        label: 'Headphone level',
        text: 'Independent volume for your headphones.',
        anchor: 'headphone',
      },
    ],
    model: '/assets/models/scarlett-4.glb',
    image: '/assets/products/scarlett-4.webp',
    bounds: bounds['scarlett-4'],
    theme: light('#b5e6d3', '#9bdac3'),
    view: { rotation: [0.2, -0.55, 0], scale: 1.05, motion: 'sway' },
  },
  {
    dbId: 'f26',
    slug: 'f26-magnetic-cooler',
    name: 'F26 Cooler',
    variant: 'Magnetic',
    family: 'cooler',
    category: 'play',
    kind: 'Magnetic phone cooler',
    price: 1500,
    compareAt: 2200,
    rating: 4.7,
    reviews: 1532,
    stock: 15,
    badge: 'Hot',
    tagline: 'Snap on. Chill out.',
    description:
      'A magnetic phone cooler with a semiconductor cold plate, an RGB fan and a live temperature readout. It snaps onto magnetic phones and cases in a second and keeps frame rates steady through long sessions.',
    features: [
      'Magnetic snap-on mount',
      'Semiconductor cold plate',
      'Live temperature display',
      'RGB fan with gold trim',
    ],
    specs: [
      ['Mount', 'Magnetic'],
      ['Cooling', 'Semiconductor plate + fan'],
      ['Power', 'USB-C (5V / 2A)'],
      ['Display', 'Digital temperature readout'],
    ],
    inBox: ['F26 Magnetic Cooler', 'USB-C cable', 'Magnetic ring adapter'],
    hotspots: [
      {
        id: 'display',
        label: 'Live readout',
        text: 'See the cold-plate temperature at a glance.',
        anchor: 'display',
      },
      {
        id: 'fan',
        label: 'RGB fan',
        text: 'Seven blades, colour-shifting glow.',
        anchor: 'fan',
      },
    ],
    model: '/assets/models/cooler-f26.glb',
    image: '/assets/products/cooler-f26.webp',
    bounds: bounds['cooler-f26'],
    theme: light('#c3b0fa', '#ae98f4'),
    view: { rotation: [0.08, -0.4, 0], scale: 0.95, motion: 'sway' },
  },
  {
    dbId: 'keyboard',
    slug: 'tf200-rgb-keyboard',
    name: 'TF200 Combo',
    variant: 'Keyboard & Mouse',
    category: 'play',
    kind: 'RGB keyboard & mouse combo',
    price: 1000,
    compareAt: 1650,
    rating: 4.6,
    reviews: 3410,
    stock: 23,
    badge: 'Combo set',
    tagline: '104 keys + optical mouse. Zero chill.',
    description:
      'A complete desktop gaming combo: full-size board with floating RGB keycaps paired with a matching 1200 DPI ergonomic optical gaming mouse. Plug in over USB and go.',
    features: [
      'Floating keycaps with RGB underglow',
      '104-key layout with dedicated numpad',
      'Matching 1200 DPI ergonomic optical mouse included',
      'Plug-and-play USB, no drivers',
    ],
    specs: [
      ['Combo', '104-key RGB keyboard + 1200 DPI optical mouse'],
      ['Backlight', 'Rainbow LED underglow, multiple modes'],
      ['Connection', 'Dual wired USB-A (1.35 m)'],
      ['Size', 'Keyboard: 440 × 130 × 32 mm · Mouse: 125 × 68 × 38 mm'],
    ],
    inBox: [
      'TF200 104-key Rainbow Keyboard',
      'Matching Ergonomic Optical Mouse',
      'Quick-start card',
    ],
    hotspots: [
      {
        id: 'wasd',
        label: 'Floating caps',
        text: 'Suspended keycaps show off the underglow.',
        anchor: 'wasd',
      },
      {
        id: 'numpad',
        label: 'Full numpad',
        text: 'Spreadsheets by day, macros by night.',
        anchor: 'numpad',
      },
      {
        id: 'mouse',
        label: '1200 DPI mouse',
        text: 'Matching ergonomic optical gaming mouse included in the combo.',
        anchor: [0.63, 0.8, 0.3],
      },
    ],
    model: '/assets/models/tf200-keyboard.glb',
    image: '/assets/previews/twolf-tf200-keyboard-web.png',
    bounds: bounds['tf200-keyboard'],
    theme: light('#d9f461', '#c8e744'),
    view: { rotation: [0.9, -0.08, 0], scale: 1.05, motion: 'sway', lift: 0.05 },
  },
  {
    dbId: 'speaker',
    slug: 'dawn-clock-speaker',
    name: 'Dawn Speaker',
    variant: 'Clock + charger',
    category: 'sound',
    kind: 'Bluetooth clock speaker',
    price: 3000,
    compareAt: 4500,
    rating: 4.7,
    reviews: 987,
    stock: 12,
    badge: 'Deal',
    tagline: 'Wake up. Charge up. Turn up.',
    description:
      'A bedside speaker that does three jobs: room-filling Bluetooth sound, a wireless charging pad for your phone, and a dimmable LED clock with a soft ambient glow.',
    features: [
      'Bluetooth 5.0 speaker with full-range driver',
      '10W Qi wireless charging pad on top',
      'Dimmable LED clock with alarm',
      'Ambient light ring',
    ],
    specs: [
      ['Connectivity', 'Bluetooth 5.0 + 3.5mm AUX'],
      ['Charging', 'Qi wireless pad (up to 10W)'],
      ['Ports', 'USB-C in, USB-A out'],
      ['Display', 'Dimmable 12/24h LED clock'],
    ],
    inBox: ['Dawn Clock Speaker', 'USB-C power cable', 'User manual'],
    hotspots: [
      {
        id: 'pad',
        label: 'Wireless pad',
        text: 'Drop your phone on top to charge overnight.',
        anchor: 'pad',
      },
      {
        id: 'clock',
        label: 'LED clock',
        text: 'Dims automatically so it never keeps you up.',
        anchor: 'clock',
      },
    ],
    model: '/assets/models/clock-speaker.glb',
    image: '/assets/products/clock-speaker.webp',
    bounds: bounds['clock-speaker'],
    theme: dark('#1d1e23', '#2a2c33'),
    view: { rotation: [0.12, -0.5, 0], scale: 1, motion: 'sway' },
    defaultVariant: 'black',
    variants: [
      {
        id: 'black',
        name: 'Dark graphite',
        color: '#25282c',
        stock: 50,
        price: 3000,
        image: '/assets/products/clock-speaker.webp',
      },
      {
        id: 'white',
        name: 'White',
        color: '#f0f2f5',
        stock: 50,
        price: 3000,
        image: '/assets/previews/speaker-web-white.png?v=1',
      },
    ],
  },
  {
    dbId: 'basic',
    slug: '3-in-1-cable-basic',
    name: '3-in-1 Cable',
    variant: 'Essential',
    family: 'cable',
    category: 'everyday',
    kind: 'Retractable charging cable',
    price: 500,
    compareAt: 850,
    rating: 4.5,
    reviews: 4120,
    stock: 40,
    tagline: 'One cable. Every port.',
    description:
      'USB-C, Lightning and Micro-USB on a single retractable reel. Pull out what you need, snap the rest away. Lives in a pocket, ends the cable drawer.',
    features: [
      'USB-C, Lightning and Micro-USB heads',
      'Retractable, tangle-free reel',
      'Two vibrant finishes',
      'Charges three devices at once (up to 2.4A)',
    ],
    specs: [
      ['Input', 'USB-A'],
      ['Outputs', 'USB-C, Lightning, Micro-USB'],
      ['Length', '1.0 m extended'],
      ['Charging', 'Up to 2.4A'],
    ],
    inBox: ['3-in-1 Retractable Cable Essential'],
    hotspots: [
      {
        id: 'usbc',
        label: 'USB-C',
        text: 'For Android, iPad and most new gear.',
        anchor: 'usbc',
      },
      {
        id: 'lightning',
        label: 'Lightning',
        text: 'For older iPhones and AirPods.',
        anchor: 'lightning',
      },
      {
        id: 'usba',
        label: 'USB-A',
        text: 'Plugs into almost any charger or laptop.',
        anchor: 'usba',
      },
    ],
    model: '/assets/models/cable-basic.glb',
    image: '/assets/products/cable-basic.webp',
    bounds: bounds['cable-basic'],
    theme: dark('#3d4cf0', '#3442dd'),
    view: { rotation: [0, -0.25, 0], scale: 1, motion: 'sway' },
    defaultVariant: 'green',
    variants: [
      {
        id: 'green',
        name: 'Sage green',
        color: '#8fa88e',
        stock: 50,
        price: 500,
        image: '/assets/previews/3-in-1-basic-web-green.png?v=1',
      },
      {
        id: 'red',
        name: 'Coral red',
        color: '#eb3d3e',
        stock: 50,
        price: 500,
        image: '/assets/products/cable-basic.webp',
      },
    ],
  },
  {
    dbId: 'bottle',
    slug: 'fold-bottle',
    name: 'Fold Bottle',
    variant: '600 ml',
    category: 'everyday',
    kind: 'Collapsible silicone bottle',
    price: 700,
    compareAt: 1100,
    rating: 4.7,
    reviews: 2290,
    stock: 31,
    badge: 'Go lightly',
    tagline: 'Drink. Squish. Go.',
    description:
      'Food-grade silicone that folds flat when you are done and pops back when you are thirsty. Leak-proof cap, carabiner clip, and zero space wasted in your bag.',
    features: [
      'Folds to 20% of its original volume',
      'Food-grade, BPA-free silicone (-50°C to 200°C)',
      'Airtight leak-proof screw cap',
      'Aluminum carabiner clip & carry loop',
    ],
    specs: [
      ['Capacity', '600 ml'],
      ['Material', '100% BPA-free food-grade silicone'],
      ['Folded size', '65 × 70 mm'],
      ['Expanded', '240 × 70 mm'],
    ],
    inBox: [
      'Fold Bottle 600 ml',
      'Aluminum carabiner clip',
      'Integrated carry loop',
    ],
    hotspots: [
      {
        id: 'cap',
        label: 'Leak-proof cap',
        text: 'Screw-top with a silicone seal.',
        anchor: [0, 0.44, 0.1],
      },
      {
        id: 'fold',
        label: 'Fold lines',
        text: 'Collapses along the origami facets.',
        anchor: [0, -0.05, 0.5],
      },
    ],
    model: '/assets/models/fold-bottle.glb',
    image: '/assets/products/fold-bottle.webp',
    bounds: bounds['fold-bottle'],
    theme: dark('#1fa39a', '#1b9189'),
    view: { rotation: [0.05, 0, -0.12], scale: 0.95, motion: 'spin' },
    defaultVariant: 'sage',
    variants: [
      {
        id: 'sage',
        name: 'Sage green',
        color: '#a2baa0',
        stock: 50,
        price: 700,
        image: '/assets/products/fold-bottle.webp',
      },
      {
        id: 'pink',
        name: 'Blush pink',
        color: '#e8abae',
        stock: 50,
        price: 700,
        image: '/assets/previews/silicone-foldable-bottle-web-pink.png',
      },
      {
        id: 'aqua',
        name: 'Aqua blue',
        color: '#46b8c9',
        stock: 50,
        price: 700,
        image: '/assets/previews/silicone-foldable-bottle-web-aqua.png',
      },
      {
        id: 'grey',
        name: 'Slate grey',
        color: '#888c96',
        stock: 50,
        price: 700,
        image: '/assets/previews/silicone-foldable-bottle-web-grey.png',
      },
    ],
  },
  {
    dbId: 'f25',
    slug: 'f25-clamp-cooler',
    name: 'F25 Cooler',
    variant: 'Clamp',
    family: 'cooler',
    category: 'play',
    kind: 'Clamp phone cooler',
    price: 1200,
    compareAt: 1900,
    rating: 4.6,
    reviews: 864,
    stock: 18,
    tagline: 'Clamp. Cool. Clutch.',
    description:
      'Spring-loaded arms grip phones from 67 mm to 85 mm wide, while a semiconductor cold plate and a silver-trimmed RGB fan keep frame rates up through long ranked sessions.',
    features: [
      'Spring clamp fits most phones',
      'Semiconductor cold plate + aluminum heatsink',
      'Temperature display',
      'Hydraulic bearing silent RGB fan',
    ],
    specs: [
      ['Mount', 'Adjustable clamp (67–85 mm)'],
      ['Cooling', 'Active semiconductor Peltier plate'],
      ['Power', 'USB-C (5V / 2A)'],
      ['Display', 'Digital temperature readout'],
    ],
    inBox: ['F25 Clamp Cooler', 'USB-C cable'],
    hotspots: [
      {
        id: 'fan',
        label: 'RGB fan',
        text: 'Translucent blades light up in rainbow.',
        anchor: [0, 0.04, 0.5],
      },
      {
        id: 'display',
        label: 'Temp display',
        text: 'Watch the plate drop below zero.',
        anchor: [0, -0.38, 0.45],
      },
    ],
    model: '/assets/models/cooler-f25.glb',
    image: '/assets/products/cooler-f25.webp',
    bounds: bounds['cooler-f25'],
    theme: light('#ff7a45', '#ff6633'),
    view: { rotation: [0.06, -0.45, 0], scale: 0.95, motion: 'sway' },
  },
  {
    dbId: 'scarlett3',
    slug: 'scarlett-solo-3rd-gen',
    name: 'Scarlett Solo',
    variant: '3rd Gen',
    family: 'scarlett',
    category: 'sound',
    kind: 'USB audio interface',
    price: 23000,
    compareAt: 28500,
    rating: 4.8,
    reviews: 5621,
    stock: 4,
    badge: 'Studio edit',
    tagline: 'The legend, now a steal.',
    description:
      'The interface that started a million bedroom studios. One mic preamp with Air, one instrument input, direct monitoring and rock-solid USB-C, built to travel.',
    features: [
      'Mic preamp with Air mode & 48V phantom',
      'Hi-Z instrument input for guitar and bass',
      'Direct monitor switch for zero-latency tracking',
      'Red aluminium unibody, built to travel',
    ],
    specs: [
      ['Inputs', '1 × XLR mic, 1 × ¼" instrument'],
      ['Outputs', '2 × balanced TRS, 1 × headphone'],
      ['Resolution', '24-bit / 192kHz'],
      ['Connection', 'USB-C, bus-powered'],
      ['Size', '143.5 × 95.8 × 43.5 mm'],
    ],
    inBox: [
      'Scarlett Solo 3rd Gen',
      'USB-C to USB-A cable',
      'Getting started guide',
    ],
    hotspots: [
      {
        id: 'xlr',
        label: 'XLR input',
        text: 'Phantom-powered for condenser mics.',
        anchor: 'xlr',
      },
      {
        id: 'air',
        label: 'AIR',
        text: 'Adds sparkle and presence to vocals.',
        anchor: 'air',
      },
      {
        id: 'output',
        label: 'Monitor',
        text: 'Machined aluminium volume dial.',
        anchor: 'output',
      },
    ],
    model: '/assets/models/scarlett-3.glb',
    image: '/assets/products/scarlett-3.webp',
    bounds: bounds['scarlett-3'],
    theme: light('#f5cbc1', '#efb5a8'),
    view: { rotation: [0.2, -0.55, 0], scale: 1.05, motion: 'sway' },
  },
  {
    dbId: 'premium',
    slug: '3-in-1-cable-premium',
    name: '3-in-1 Cable',
    variant: 'Premium',
    family: 'cable',
    category: 'everyday',
    kind: 'Retractable charging cable',
    price: 700,
    compareAt: 1200,
    rating: 4.8,
    reviews: 1876,
    stock: 22,
    tagline: 'The pocket hero, polished.',
    description:
      'Our premium reel in 7 expressive finishes with smooth dual-direction ratchet reel, reinforced flat ribbon cable and up to 3.0A fast charging.',
    features: [
      '7 expressive anodized & matte finishes',
      'Smooth dual-direction ratchet reel (5 stop lengths)',
      'Up to 3.0A high-speed charging',
      'USB-C, Lightning and Micro-USB',
    ],
    specs: [
      ['Input', 'USB-A'],
      ['Outputs', 'USB-C, Lightning, Micro-USB'],
      ['Length', '1.2 m extended (52 mm reel)'],
      ['Current', 'Up to 3.0A fast charging'],
    ],
    inBox: ['3-in-1 Retractable Cable Premium', 'Protective packaging'],
    hotspots: [
      {
        id: 'usbc',
        label: 'USB-C',
        text: 'Reinforced housing, high-speed contacts.',
        anchor: 'usbc',
      },
      {
        id: 'usba',
        label: 'USB-A',
        text: 'Plugs into almost any charger or laptop.',
        anchor: 'usba',
      },
    ],
    model: '/assets/models/cable-premium.glb',
    image: '/assets/products/cable-premium.webp',
    bounds: bounds['cable-premium'],
    theme: dark('#4b34b4', '#4230a2'),
    view: { rotation: [1.05, 0, 0.15], scale: 1.05, motion: 'sway' },
    defaultVariant: 'lavender',
    variants: [
      {
        id: 'red',
        name: 'Crimson red',
        color: '#c52233',
        stock: 50,
        price: 700,
        image: '/assets/previews/3-in-1-premium-web-red.png?v=1',
      },
      {
        id: 'navy',
        name: 'Navy blue',
        color: '#1a294a',
        stock: 50,
        price: 700,
        image: '/assets/previews/3-in-1-premium-web-navy.png?v=1',
      },
      {
        id: 'green',
        name: 'Pine green',
        color: '#2d5a43',
        stock: 50,
        price: 700,
        image: '/assets/previews/3-in-1-premium-web-green.png?v=1',
      },
      {
        id: 'black',
        name: 'Obsidian black',
        color: '#1f232b',
        stock: 50,
        price: 700,
        image: '/assets/previews/3-in-1-premium-web-black.png?v=1',
      },
      {
        id: 'white',
        name: 'Pearl white',
        color: '#f5f6f8',
        stock: 50,
        price: 700,
        image: '/assets/previews/3-in-1-premium-web-white.png?v=1',
      },
      {
        id: 'orange',
        name: 'Sunset orange',
        color: '#f26435',
        stock: 50,
        price: 700,
        image: '/assets/previews/3-in-1-premium-web-orange.png?v=1',
      },
      {
        id: 'lavender',
        name: 'Soft lavender',
        color: '#c6bfd4',
        stock: 50,
        price: 700,
        image: '/assets/products/cable-premium.webp',
      },
    ],
  },
  {
    dbId: 'f18',
    slug: 'f18-clamp-cooler',
    name: 'F18 Cooler',
    variant: 'Clamp',
    family: 'cooler',
    category: 'play',
    kind: 'Clamp phone cooler',
    price: 1000,
    compareAt: 1600,
    rating: 4.5,
    reviews: 652,
    stock: 6,
    tagline: 'Small cooler, big frames.',
    description:
      'Our most affordable cooler: a compact spring-loaded clamp body, an ice-blue turbo fan and violet halo lighting that clips right on.',
    features: [
      'Compact clamp design (65–88 mm)',
      'Centrifugal silent turbo fan',
      'Atmospheric violet LED halo',
      'Low-noise motor',
    ],
    specs: [
      ['Mount', 'Adjustable clamp (65–88 mm)'],
      ['Cooling', 'Centrifugal silent turbo fan'],
      ['Power', 'USB-C'],
      ['Weight', '52g'],
    ],
    inBox: ['F18 Clamp Cooler', 'USB-C cable'],
    hotspots: [
      {
        id: 'fan',
        label: 'Ice fan',
        text: 'Blue-lit blades push cold air across the plate.',
        anchor: [0, 0.06, 0.5],
      },
      {
        id: 'display',
        label: 'Temp display',
        text: 'Live readout on the chin.',
        anchor: [0, -0.32, 0.45],
      },
    ],
    model: '/assets/models/cooler-f18.glb',
    image: '/assets/products/cooler-f18.webp',
    bounds: bounds['cooler-f18'],
    theme: light('#ffe27a', '#ffd651'),
    view: { rotation: [0.06, -0.45, 0], scale: 0.95, motion: 'sway' },
  },
];

export const productBySlug = Object.fromEntries(
  products.map((p) => [p.slug, p]),
) as Record<string, Product>;

export const productByDbId = Object.fromEntries(
  products.map((p) => [p.dbId, p]),
) as Record<string, Product>;

export function findProduct(list: Product[], slugOrId: string | null | undefined): Product | undefined {
  if (!slugOrId) return undefined;
  return list.find((p) => p.slug === slugOrId || p.dbId === slugOrId);
}

const SLUG_MAP: Record<string, string> = Object.fromEntries(
  products.map((p) => [p.dbId, p.slug]),
);

const CATEGORY_MAP: Record<DbProductWithVariants['category'], Category> = {
  Audio: 'sound',
  Gaming: 'play',
  Everyday: 'everyday',
};

/**
 * Merge live PostgreSQL catalog records (prices, active status, badges, variants & stock)
 * with the rich 3D presentation metadata (bounds, hotspots, themes, GLB models).
 */
export function mergeDbProducts(dbRows: DbProductWithVariants[]): Product[] {
  if (!dbRows || dbRows.length === 0) return products;

  const dbById = new Map<string, DbProductWithVariants>();
  for (const row of dbRows) {
    dbById.set(row.id, row);
    dbById.set(row.slug, row);
  }

  const merged: Product[] = [];

  // Preserve curated storefront order for known products
  for (const base of products) {
    const dbMatch = dbById.get(base.dbId) || dbById.get(base.slug);
    if (!dbMatch) {
      // Only hide if DB returned records and this product is absent/deactivated
      continue;
    }
    const activeVariants = dbMatch.variants.filter((v) => v.active);
    const totalStock =
      activeVariants.length > 0
        ? activeVariants.reduce((sum, v) => sum + Math.max(0, v.stock), 0)
        : base.stock;

    const livePrice = dbMatch.price > 0 ? dbMatch.price : base.price;
    const compareAt =
      base.compareAt > livePrice
        ? base.compareAt
        : Math.round((livePrice * 1.25) / 100) * 100;

    // Preserve static multi-color variants merged with DB stock & price overrides
    const mergedVariants: ProductVariantOption[] | undefined =
      base.variants && base.variants.length > 0
        ? base.variants.map((bv) => {
            const dv = activeVariants.find(
              (v) => v.variantCode === bv.id || v.id === bv.id,
            );
            return {
              ...bv,
              name: dv?.name || bv.name,
              color: dv?.color || bv.color,
              stock: dv ? dv.stock : bv.stock,
              price: dv?.price && dv.price > 0 ? dv.price : livePrice,
              image: bv.image || dv?.image,
            };
          })
        : activeVariants.length > 1
          ? activeVariants.map((dv) => ({
              id: dv.variantCode,
              name: dv.name,
              color: dv.color,
              stock: dv.stock,
              price: dv.price > 0 ? dv.price : livePrice,
              image: dv.image,
            }))
          : undefined;

    merged.push({
      ...base,
      category: CATEGORY_MAP[dbMatch.category] || base.category,
      price: livePrice,
      compareAt,
      stock: totalStock,
      badge: dbMatch.badge ?? base.badge,
      description: dbMatch.description || base.description,
      features:
        dbMatch.features && dbMatch.features.length > 0
          ? dbMatch.features
          : base.features,
      defaultVariant: dbMatch.defaultVariant || base.defaultVariant,
      variants: mergedVariants,
    });
  }

  // Append any new admin-created products not in the default 10
  const knownDbIds = new Set(products.map((p) => p.dbId));
  for (const row of dbRows) {
    if (knownDbIds.has(row.id) || knownDbIds.has(row.slug)) continue;
    const mappedSlug = SLUG_MAP[row.slug] || row.slug;
    const activeVariants = row.variants.filter((v) => v.active);
    const totalStock =
      activeVariants.length > 0
        ? activeVariants.reduce((sum, v) => sum + Math.max(0, v.stock), 0)
        : 20;
    const price = row.price > 0 ? row.price : 1000;
    const fallbackImg =
      activeVariants[0]?.image || `/assets/previews/${row.file}.png`;

    merged.push({
      dbId: row.id,
      slug: mappedSlug,
      name: row.name,
      variant: row.finish || 'Standard',
      category: CATEGORY_MAP[row.category] || 'everyday',
      kind: `${row.category} gear`,
      price,
      compareAt: Math.round((price * 1.25) / 100) * 100,
      rating: 4.8,
      reviews: 120,
      stock: totalStock,
      badge: row.badge,
      tagline: row.badge || 'Curated drop.',
      description: row.description,
      features: row.features || [],
      specs: [['Finish', row.finish || 'Standard']],
      inBox: [row.name],
      hotspots: [],
      model: `/assets/models/${row.file}.glb`,
      image: fallbackImg,
      bounds: bounds['clock-speaker'],
      theme: light('#ece8e1', '#d8d2c7'),
      view: { rotation: [0.1, -0.45, 0], scale: 1, motion: 'sway' },
      defaultVariant: row.defaultVariant,
      variants:
        activeVariants.length > 1
          ? activeVariants.map((v) => ({
              id: v.variantCode,
              name: v.name,
              color: v.color,
              stock: v.stock,
              price: v.price > 0 ? v.price : price,
              image: v.image,
            }))
          : undefined,
    });
  }

  return merged.length > 0 ? merged : products;
}

export const categories: {
  id: Category;
  name: string;
  blurb: string;
  color: string;
  cover: string;
}[] = [
  {
    id: 'sound',
    name: 'Sound',
    blurb: 'Interfaces & speakers',
    color: '#b5e6d3',
    cover: 'scarlett-solo-4th-gen',
  },
  {
    id: 'play',
    name: 'Play',
    blurb: 'Keyboards & coolers',
    color: '#c3b0fa',
    cover: 'f26-magnetic-cooler',
  },
  {
    id: 'everyday',
    name: 'Everyday',
    blurb: 'Cables & carry',
    color: '#1fa39a',
    cover: '3-in-1-cable-basic',
  },
];

export const familyLabel: Record<string, string> = {
  scarlett: 'Generation',
  cooler: 'Model',
  cable: 'Edition',
};

export function familyOf(p: Product, list: Product[] = products) {
  return p.family ? list.filter((x) => x.family === p.family) : [p];
}

export function discount(p: Product) {
  if (p.compareAt <= p.price) return 0;
  return Math.round((1 - p.price / p.compareAt) * 100);
}

/** Free delivery across Nepal over Rs. 2,000 (standard shipping is calculated at checkout). */
export const FREE_SHIPPING = 2000;

