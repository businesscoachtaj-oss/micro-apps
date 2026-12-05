// src/lib/aisles.ts: the supermarket aisles for the shopping list. Copied unchanged from Totality Nutrition
// (totalitynutrition-1 lib/grocery.ts, the Aisles section) so the list is grouped the same way.

export type Aisle = 'fruit_veg' | 'meat_seafood' | 'dairy_eggs' | 'bakery' | 'pantry' | 'frozen' | 'drinks' | 'snacks' | 'other'
// Store walk order: produce first, frozen last.
export const AISLE_ORDER: Aisle[] = ['fruit_veg', 'bakery', 'meat_seafood', 'dairy_eggs', 'pantry', 'snacks', 'drinks', 'frozen', 'other']
export const AISLE_LABELS: Record<Aisle, string> = {
  fruit_veg: 'Fruit & veg',
  meat_seafood: 'Meat & seafood',
  dairy_eggs: 'Dairy & eggs',
  bakery: 'Bakery',
  pantry: 'Pantry',
  frozen: 'Frozen',
  drinks: 'Drinks',
  snacks: 'Snacks',
  other: 'Other',
}

// foods.category values seen in the DB (AFCD slugs, OFF slugs, and the app's own
// short categories). Broad ones ("Protein", "Carbs", "plant-based-foods-and-beverages",
// "miscellaneous", "cereal-based-products-and-dishes") are left to the keyword map.
const CATEGORY_AISLE: Record<string, Aisle> = {
  'fruit-products-and-dishes': 'fruit_veg',
  'vegetable-products-and-dishes': 'fruit_veg',
  'vegetables': 'fruit_veg',
  'fruit': 'fruit_veg',
  'meat-poultry-and-game-products-and-dishes': 'meat_seafood',
  'fish-and-seafood-products-and-dishes': 'meat_seafood',
  'seafood': 'meat_seafood',
  'meats-and-their-products': 'meat_seafood',
  'reptiles-amphibia-and-insects': 'meat_seafood',
  'milk-products-and-dishes': 'dairy_eggs',
  'dairies': 'dairy_eggs',
  'dairy': 'dairy_eggs',
  'egg-products-and-dishes': 'dairy_eggs',
  'cereals-and-cereal-products': 'pantry',
  'legume-and-pulse-products-and-dishes': 'pantry',
  'legumes': 'pantry',
  'seed-and-nut-products-and-dishes': 'pantry',
  'condiments': 'pantry',
  'savoury-sauces-and-condiments': 'pantry',
  'fats-and-oils': 'pantry',
  'fats': 'pantry',
  'sugar-products-and-dishes': 'pantry',
  'sweeteners': 'pantry',
  'spreads': 'pantry',
  'canned-foods': 'pantry',
  'dried-products': 'pantry',
  'stir-fry-sauce': 'pantry',
  'soup': 'pantry',
  'breakfasts': 'pantry',
  'special-dietary-foods': 'pantry',
  'dietary-supplements': 'pantry',
  'thai-curry-kit': 'pantry',
  'snacks': 'snacks',
  'snack-foods': 'snacks',
  'confectionery-and-cereal-nut-fruit-seed-bars': 'snacks',
  'desserts': 'snacks',
  'pea-crisps': 'snacks',
  'beverages-and-beverages-preparations': 'drinks',
  'non-alcoholic-beverages': 'drinks',
  'beverages': 'drinks',
  'drinks': 'drinks',
  'alcoholic-beverages': 'drinks',
  'frozen-foods': 'frozen',
}

// Checked before foods.category: these override it (frozen berries, juice, bread).
const STRONG_RULES: [RegExp, Aisle][] = [
  [/\b(frozen|ice cream|gelato)\b/, 'frozen'],
  [/\b(bread|sourdough|loaf|wrap|tortilla|pita|bagel|croissant|crumpet|muffin|bun|naan|baguette|brioche|focaccia)\b/, 'bakery'],
  [/\b(canned|tinned)\b/, 'pantry'],
  [/\b(peanut|almond|cashew|nut) butter\b|\bcoconut (milk|cream)\b/, 'pantry'],
  [/\b(juice|soft drink|cola|lemonade|kombucha|cordial|soda|mineral water|sparkling water|energy drink|sports drink)\b/, 'drinks'],
]
const KEYWORD_RULES: [RegExp, Aisle][] = [
  [/\b(stock|broth|sauce|gravy|soup|seasoning|spice|paste|passata|marinara|pesto|salsa|mayonnaise|mustard|ketchup)\b/, 'pantry'],
  [/\b(water|coffee|tea|beer|wine|electrolyte)\b/, 'drinks'],
  [/\b(milk|yoghurt|yogurt|cheese|parmesan|ricotta|riccota|feta|mozzarella|haloumi|halloumi|cottage|butter|cream|kefir|filmjolk|filmmjolk|custard|egg|tofu|tempeh|dip|hummus)\b/, 'dairy_eggs'],
  [/\b(chicken|beef|pork|lamb|turkey|kangaroo|veal|mince|steak|bacon|ham|prosciutto|salami|sausage|fish|salmon|tuna|prawn|shrimp|barramundi|cod|snapper|basa|trout|mussel|calamari|squid|crab|lobster|oyster|schnitzel|chorizo|duck|rissole|patty|burger)\b/, 'meat_seafood'],
  [/\b(chip|crisp|chocolate|biscuit|cookie|bar|popcorn|lolly|lollie|cracker|pretzel|jerky|rice cake|corn thin)\b/, 'snacks'],
  [/\b(apple|banana|berry|blueberry|strawberry|raspberry|blackberry|orange|mandarin|lemon|lime|avocado|tomato|lettuce|spinach|kale|rocket|salad|slaw|onion|shallot|garlic|ginger|potato|carrot|zucchini|broccoli|broccolini|cauliflower|capsicum|cucumber|mushroom|celery|pea|green bean|corn|pumpkin|chive|parsley|coriander|basil|mint|chilli|grape|mango|pineapple|pear|peach|nectarine|plum|kiwi|kiwifruit|melon|watermelon|rockmelon|cherry|asparagus|beetroot|cabbage|eggplant|leek|bok choy|choy|silverbeet|sprout|radish|fennel|herb|fig|passionfruit|papaya|pawpaw|lychee|edamame|vegetable|veg|fruit)\b/, 'fruit_veg'],
  [/\b(rice|pasta|spaghetti|penne|fusilli|macaroni|spiral|noodle|oat|porridge|quinoa|couscous|flour|sugar|oil|vinegar|honey|jam|vegemite|spread|nut|almond|cashew|walnut|peanut|seed|chia|lentil|chickpea|bean|salt|pepper|cereal|muesli|granola|weet bix|whey|protein|fibre|psyllium|soy|tahini|date)\b/, 'pantry'],
]

export function aisleFor(key: string, category?: string | null): Aisle {
  for (const [re, a] of STRONG_RULES) if (re.test(key)) return a
  if (category) {
    const c = CATEGORY_AISLE[category] ?? CATEGORY_AISLE[category.toLowerCase()]
    if (c) return c
  }
  for (const [re, a] of KEYWORD_RULES) if (re.test(key)) return a
  return 'other'
}
