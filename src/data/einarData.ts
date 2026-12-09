export type TeeCategory = "all" | "boxy" | "tailored" | "graphic";

export type TeeSize = "S" | "M" | "L" | "XL" | "XXL";

export interface TeeProduct {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  priceInr: number;
  gsm: string;
  fit: string;
  category: Exclude<TeeCategory, "all">;
  colourName: string;
  swatchHex: string;
  image: string;
  badge: string;
  description: string;
  highlights: string[];
  sizes: TeeSize[];
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export const TEE_PRODUCTS: TeeProduct[] = [
  {
    id: "en-01-obsidian",
    code: "EN-01",
    name: "Jet Black Spartan Tee",
    subtitle: "Silver Spartan Chest Logo",
    priceInr: 2499,
    gsm: "High Quality",
    fit: "Relaxed Boxy",
    category: "boxy",
    colourName: "Jet Black",
    swatchHex: "#111215",
    image: "/images/tee-obsidian-front.jpg",
    badge: "Bestseller",
    description:
      "Made from high-quality combed Indian cotton with a structured ribbed neck and relaxed shoulders. Finished with a clean silver Spartan logo on the chest.",
    highlights: [
      "100% pure long-fibre combed cotton",
      "Soft matte wash that stays cool in Indian heat",
      "Strong double stitching on sleeves and bottom hem",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
  },
  {
    id: "en-02-chalk",
    code: "EN-02",
    name: "Off-White Spartan Tee",
    subtitle: "Black Spartan Chest Logo",
    priceInr: 2499,
    gsm: "High Quality",
    fit: "Relaxed Boxy",
    category: "boxy",
    colourName: "Off-White",
    swatchHex: "#EAECE8",
    image: "/images/tee-chalk-front.jpg",
    badge: "New",
    description:
      "Clean off-white t-shirt stitched solid enough so it is never see-through. Holds its crisp shape all day and features a sharp black Spartan logo on the chest.",
    highlights: [
      "High-quality dense cotton — zero see-through",
      "Pre-washed so it will not shrink or lose collar shape",
      "Relaxed chest fit with neat drop sleeves",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
  },
  {
    id: "en-03-carbon",
    code: "EN-03",
    name: "Dark Grey Spear Tee",
    subtitle: "Matte Black Spear Back Print",
    priceInr: 2799,
    gsm: "High Quality",
    fit: "Relaxed Boxy",
    category: "graphic",
    colourName: "Dark Grey",
    swatchHex: "#31343A",
    image: "/images/tee-carbon-back.jpg",
    badge: "Back Print",
    description:
      "Washed dark grey t-shirt with a soft matte look. Features a bold matte-black spear print on the upper back inspired by the EINAR logo.",
    highlights: [
      "Breathable print that never feels heavy or sticky",
      "Special mineral wash for a rich dark grey tone",
      "Wide shoulders for an easy, clean look",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
  },
  {
    id: "en-04-ash",
    code: "EN-04",
    name: "Ash Grey Daily Tee",
    subtitle: "Tag-Free Comfort Fit",
    priceInr: 2299,
    gsm: "High Quality",
    fit: "Regular Smart",
    category: "tailored",
    colourName: "Ash Grey",
    swatchHex: "#9EA3AB",
    image: "/images/tee-ash-front.jpg",
    badge: "Daily Fit",
    description:
      "A neat, closer everyday fit in soft ash grey. Made in breathable high-quality combed cotton with a tag-free neck inside so nothing scratches your skin.",
    highlights: [
      "Breathable soft combed cotton for all-day wear",
      "No scratchy neck tags — smooth finish inside",
      "Clean regular shoulder cut for easy layering",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
  },
];

export interface EmblemAnatomyItem {
  code: string;
  title: string;
  element: string;
  meaning: string;
}

export const EMBLEM_ANATOMY: EmblemAnatomyItem[] = [
  {
    code: "01",
    title: "Spartan Helmet",
    element: "Calm Strength",
    meaning:
      "Blended straight into the left side of the letter E — standing for inner strength, focus, and quiet confidence every day.",
  },
  {
    code: "02",
    title: "Forward Spear",
    element: "Clear Direction",
    meaning:
      "Forms the middle line of the E, pointing forward to represent steady progress, energy, and clear goals.",
  },
  {
    code: "03",
    title: "Versatile Palette",
    element: "All Colours",
    meaning:
      "Clean, wearable colourways across neutrals and rich everyday shades — crafted for effortless styling without loud graphics.",
  },
  {
    code: "04",
    title: "The EINAR Name",
    element: "Sharp Lettering",
    meaning:
      "Bold geometric letters with clean sharp edges and our motto 'The One Warrior' — designed to look crisp on every tee.",
  },
];

export interface CraftSpecTab {
  id: string;
  label: string;
  metric: string;
  headline: string;
  copy: string;
  specs: { label: string; value: string }[];
}

export const CRAFT_TABS: CraftSpecTab[] = [
  {
    id: "knit",
    label: "Quality Materials",
    metric: "High Quality",
    headline: "Quality materials crafted to keep their neat shape all day.",
    copy: "Normal market t-shirts feel thin and lose shape quickly. EINAR uses structured, high-grade fabrics so your tee always sits cleanly on your body.",
    specs: [
      { label: "Fabric Standard", value: "Fine Quality Materials" },
      { label: "Shrink Control", value: "Pre-Washed, No Shrink" },
      { label: "Opacity", value: "Not See-Through" },
    ],
  },
  {
    id: "collar",
    label: "Strong Neck",
    metric: "Ribbed Collar",
    headline: "Structured ribbed crew neck that will not stretch out or sag.",
    copy: "Most t-shirts go loose around the collar after a few washes. Our structured ribbed neck has strong double stitching so it always stays neat and snug around your collarbone.",
    specs: [
      { label: "Neck Build", value: "Reinforced Rib Collar" },
      { label: "Shape Hold", value: "No Loose Collar" },
      { label: "Inside Label", value: "Smooth & Tag-Free" },
    ],
  },
  {
    id: "geometry",
    label: "Clean Fit",
    metric: "Relaxed Cut",
    headline: "Dropped shoulder fit that looks sharp without feeling baggy.",
    copy: "Slightly dropped shoulder seams give a smart, broad look across the chest while keeping the shirt length neat at the waist — cut cleanly for Indian body shapes.",
    specs: [
      { label: "Shoulder Cut", value: "Relaxed Drop Fit" },
      { label: "Sleeves", value: "Neat Mid-Arm Length" },
      { label: "Stitching", value: "Double-Stitched Seams" },
    ],
  },
  {
    id: "wash",
    label: "Soft Wash",
    metric: "Bio-Washed",
    headline: "Washed for a cool, soft touch in Indian weather.",
    copy: "Every tee goes through a gentle bio-wash before packing to clear rough lint, stop fabric bobbles, and give a cool, smooth matte feel even on warm humid days.",
    specs: [
      { label: "Skin Feel", value: "Soft & Breathable" },
      { label: "Side Seams", value: "No Twisting After Wash" },
      { label: "Colour Hold", value: "Long-Lasting Dye" },
    ],
  },
];

export interface SizeChartRow {
  size: string;
  toFitChestIn: string;
  garmentChestIn: string;
  lengthIn: string;
  sleevesIn: string;
}

export const FIT_COMPARISON: SizeChartRow[] = [
  { size: "XS", toFitChestIn: "36", garmentChestIn: "43", lengthIn: "27", sleevesIn: "15" },
  { size: "S", toFitChestIn: "38", garmentChestIn: "45", lengthIn: "27.5", sleevesIn: "15.5" },
  { size: "M", toFitChestIn: "40", garmentChestIn: "47", lengthIn: "28", sleevesIn: "16" },
  { size: "L", toFitChestIn: "42", garmentChestIn: "49", lengthIn: "29", sleevesIn: "16.5" },
  { size: "XL", toFitChestIn: "44", garmentChestIn: "51", lengthIn: "29.5", sleevesIn: "17" },
  { size: "XXL", toFitChestIn: "46", garmentChestIn: "53", lengthIn: "30", sleevesIn: "17.5" },
  { size: "XXXL", toFitChestIn: "48", garmentChestIn: "55", lengthIn: "30.5", sleevesIn: "18" },
];
