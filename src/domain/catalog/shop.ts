import type { ShopItem, ShopSlot } from '../types';

// Everything in the shop is cosmetic and bought with FoundyCoins earned in the
// app. There are no real-money purchases, loot boxes or random rewards.
const item = (id: string, slot: ShopSlot, name: string, description: string, price: number, rarity: ShopItem['rarity'], extra: Partial<ShopItem> = {}): ShopItem =>
  ({ id, slot, name, description, price, rarity, ...extra });

export const SHOP_ITEMS: ShopItem[] = [
  // Head
  item('head-cap', 'head', 'Coach Cap', 'A backwards cap for serious business.', 60, 'common'),
  item('head-beanie', 'head', 'Cosy Beanie', 'Bobble included, no extra charge.', 80, 'common'),
  item('head-sweatband', 'head', 'Retro Sweatband', 'Pure 80s aerobics energy.', 50, 'common', { free: true }),
  item('head-party', 'head', 'Party Hat', 'Every finished workout is a party.', 90, 'uncommon'),
  item('head-viking', 'head', 'Viking Helmet', 'For conquering leg day.', 220, 'rare', { requiresLevel: 5 }),
  item('head-crown', 'head', 'Golden Crown', 'Royalty of rest days.', 400, 'epic', { requiresLevel: 10 }),
  item('head-santa', 'head', 'Festive Hat', 'Seasonal: jolly and slightly too big.', 120, 'uncommon', { seasonal: 'December' }),
  item('head-pumpkin', 'head', 'Pumpkin Hat', 'Seasonal: spooky squats.', 120, 'uncommon', { seasonal: 'October' }),
  // Eyes
  item('eyes-shades', 'eyes', 'Cool Shades', 'Too cool for cardio. Does cardio anyway.', 70, 'common'),
  item('eyes-star', 'eyes', 'Star Glasses', 'You are the main character.', 140, 'uncommon'),
  item('eyes-nerd', 'eyes', 'Study Specs', 'Reading the form guide carefully.', 60, 'common'),
  item('eyes-goggles', 'eyes', 'Swim Goggles', 'Lane three, ready to splash.', 110, 'uncommon'),
  // Ears
  item('ears-headphones', 'ears', 'Big Headphones', 'Playing your hype playlist.', 120, 'uncommon'),
  item('ears-earbuds', 'ears', 'Neon Earbuds', 'Wireless and glowing.', 90, 'common'),
  // Body
  item('body-tank', 'body', 'Gym Tank', 'Ready for any rack.', 80, 'common', { free: true }),
  item('body-hoodie', 'body', 'Cosy Hoodie', 'Warm-up approved.', 100, 'common'),
  item('body-jersey', 'body', 'Sports Jersey', 'Lucky number 01.', 130, 'uncommon'),
  item('body-suit', 'body', 'Sharp Suit', 'Business on top, burpees below.', 260, 'rare', { requiresLevel: 6 }),
  item('body-cape', 'body', 'Hero Cape', 'Every rest day is heroic.', 320, 'epic', { requiresLevel: 8 }),
  item('body-sweater', 'body', 'Holiday Sweater', 'Seasonal: knitted with festive cheer.', 150, 'uncommon', { seasonal: 'December' }),
  item('body-karate', 'body', 'Martial Arts Gi', 'Black belt in stretching.', 200, 'rare'),
  // Feet
  item('feet-sneakers', 'feet', 'Speedy Sneakers', 'Go faster stripes included.', 70, 'common', { free: true }),
  item('feet-hightops', 'feet', 'Court High-tops', 'Built for jump shots.', 110, 'uncommon'),
  item('feet-flippers', 'feet', 'Flippers', 'Excellent in the pool, chaotic on land.', 130, 'uncommon'),
  item('feet-gold', 'feet', 'Golden Kicks', 'Shiny. Very shiny.', 350, 'epic', { requiresLevel: 12 }),
  // Backgrounds
  item('bg-park', 'background', 'Sunny Park', 'Trees, sky and a friendly breeze.', 0, 'common', { free: true }),
  item('bg-gym', 'background', 'Neon Gym', 'Racks, plates and good vibes.', 120, 'uncommon'),
  item('bg-beach', 'background', 'Beach Day', 'Waves for your warm-up.', 150, 'uncommon'),
  item('bg-mountain', 'background', 'Mountain Peak', 'You made it to the top.', 200, 'rare', { requiresLevel: 4 }),
  item('bg-night', 'background', 'City Nights', 'Late-night stretch session.', 180, 'rare'),
  item('bg-space', 'background', 'Outer Space', 'Zero gravity squats.', 380, 'epic', { requiresLevel: 10 }),
  item('bg-snow', 'background', 'Snow Globe', 'Seasonal: a frosty wonderland.', 160, 'uncommon', { seasonal: 'December' }),
  // Celebrations
  item('cel-confetti', 'celebration', 'Confetti Pop', 'The classic celebration.', 0, 'common', { free: true }),
  item('cel-stars', 'celebration', 'Star Burst', 'Sparkly stars on every win.', 120, 'uncommon'),
  item('cel-hearts', 'celebration', 'Heart Shower', 'Self-love, literally raining.', 120, 'uncommon'),
  item('cel-fireworks', 'celebration', 'Fireworks', 'Big wins deserve big bangs.', 250, 'rare', { requiresLevel: 6 }),
  // Dashboard themes
  item('theme-classic', 'dashTheme', 'Foundy Orange', 'The original FoundyFit glow.', 0, 'common', { free: true }),
  item('theme-ocean', 'dashTheme', 'Ocean Breeze', 'Cool blues for calm focus.', 150, 'uncommon'),
  item('theme-forest', 'dashTheme', 'Forest Trail', 'Fresh greens from the trailhead.', 150, 'uncommon'),
  item('theme-grape', 'dashTheme', 'Grape Soda', 'Fizzy purple energy.', 200, 'rare'),
  item('theme-sunset', 'dashTheme', 'Sunset Run', 'Pink skies after an evening jog.', 200, 'rare', { requiresLevel: 5 }),
  // Profile decorations
  item('frame-none', 'frame', 'No frame', 'Clean and simple.', 0, 'common', { free: true }),
  item('frame-orange', 'frame', 'Foundy Ring', 'An orange ring for your avatar.', 60, 'common'),
  item('frame-rainbow', 'frame', 'Rainbow Ring', 'Every colour, every activity.', 160, 'rare'),
  item('frame-gold', 'frame', 'Golden Laurel', 'For the dedicated.', 300, 'epic', { requiresLevel: 10 }),
  // Custom titles
  item('title-stretch-wizard', 'title', 'Stretch Wizard', 'A title for the bendiest among us.', 80, 'uncommon'),
  item('title-cardio-comet', 'title', 'Cardio Comet', 'Zoom zoom.', 80, 'uncommon'),
  item('title-hydration-hero', 'title', 'Hydration Hero', 'Glass half full, always.', 80, 'uncommon'),
  item('title-sleep-sage', 'title', 'Sleep Sage', 'Master of the nap arts.', 80, 'uncommon'),
  item('title-rep-rascal', 'title', 'Rep Rascal', 'Mischief, but make it fitness.', 120, 'rare'),
  item('title-chill-champion', 'title', 'Chill Champion', 'Rest days are a sport too.', 120, 'rare'),
];

export const SHOP_MAP = Object.fromEntries(SHOP_ITEMS.map((i) => [i.id, i])) as Record<string, ShopItem>;

export const SLOT_LABELS: Record<ShopSlot, string> = {
  head: 'Hats', eyes: 'Eyewear', ears: 'Headphones', body: 'Outfits', feet: 'Sneakers', background: 'Backgrounds',
  celebration: 'Celebrations', dashTheme: 'Dashboard themes', frame: 'Profile decorations', title: 'Titles',
};

export const STARTER_ITEMS = SHOP_ITEMS.filter((i) => i.free).map((i) => i.id);

export const MASCOT_COLORS: { id: string; name: string; body: string; shade: string }[] = [
  { id: 'orange', name: 'Foundy Orange', body: '#F97316', shade: '#EA580C' },
  { id: 'purple', name: 'Iris Purple', body: '#6366F1', shade: '#4F46E5' },
  { id: 'green', name: 'Go Green', body: '#22C55E', shade: '#16A34A' },
  { id: 'teal', name: 'Lagoon', body: '#14B8A6', shade: '#0D9488' },
  { id: 'pink', name: 'Bubblegum', body: '#EC4899', shade: '#DB2777' },
  { id: 'yellow', name: 'Sunny', body: '#EAB308', shade: '#CA8A04' },
  { id: 'sky', name: 'Sky', body: '#0EA5E9', shade: '#0284C7' },
];

export const mascotColor = (id?: string) => MASCOT_COLORS.find((c) => c.id === id) ?? MASCOT_COLORS[0];

export function isSeasonalAvailable(it: ShopItem, now: Date = new Date()): boolean {
  if (!it.seasonal) return true;
  const month = now.toLocaleString('en', { month: 'long' });
  return month === it.seasonal;
}
