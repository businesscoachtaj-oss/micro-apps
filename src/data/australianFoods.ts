// constants/australian-foods.ts
// Local dataset of common Australian foods for offline food library search.
// Per-100g nutritional values (or per-100ml for liquids).
// Used as a fallback/supplement when the remote foods table is empty.

export type LocalFood = {
  id: string
  name: string
  brand: string | null
  category: string
  calories_per_100g: number
  protein_per_100g: number
  carbs_per_100g: number
  fat_per_100g: number
  default_serving_g: number
  serving_label: string | null
}

export const AUSTRALIAN_FOODS: LocalFood[] = [
  // ── Proteins ──────────────────────────────────────────────────────────────
  { id: 'au_chicken-breast', name: 'Chicken Breast', brand: null, category: 'Protein', calories_per_100g: 165, protein_per_100g: 31, carbs_per_100g: 0, fat_per_100g: 3.6, default_serving_g: 150, serving_label: '1 breast' },
  { id: 'au_salmon', name: 'Atlantic Salmon', brand: null, category: 'Protein', calories_per_100g: 208, protein_per_100g: 20, carbs_per_100g: 0, fat_per_100g: 13, default_serving_g: 150, serving_label: '1 fillet' },
  { id: 'au_tuna-canned', name: 'Tuna (canned in water)', brand: null, category: 'Protein', calories_per_100g: 116, protein_per_100g: 26, carbs_per_100g: 0, fat_per_100g: 1, default_serving_g: 95, serving_label: '1 can' },
  { id: 'au_beef-mince', name: 'Lean Beef Mince', brand: null, category: 'Protein', calories_per_100g: 215, protein_per_100g: 20, carbs_per_100g: 0, fat_per_100g: 15, default_serving_g: 150, serving_label: null },
  { id: 'au_turkey-breast', name: 'Turkey Breast', brand: null, category: 'Protein', calories_per_100g: 157, protein_per_100g: 29, carbs_per_100g: 0, fat_per_100g: 3.5, default_serving_g: 150, serving_label: null },
  { id: 'au_tofu-firm', name: 'Firm Tofu', brand: null, category: 'Protein', calories_per_100g: 76, protein_per_100g: 8, carbs_per_100g: 2, fat_per_100g: 4, default_serving_g: 150, serving_label: null },
  { id: 'au_eggs', name: 'Eggs (whole)', brand: null, category: 'Protein', calories_per_100g: 155, protein_per_100g: 13, carbs_per_100g: 1.1, fat_per_100g: 11, default_serving_g: 60, serving_label: '1 large egg' },
  { id: 'au_steak-eye-fillet', name: 'Beef Eye Fillet', brand: null, category: 'Protein', calories_per_100g: 174, protein_per_100g: 28, carbs_per_100g: 0, fat_per_100g: 7, default_serving_g: 200, serving_label: null },
  { id: 'au_pork-tenderloin', name: 'Pork Tenderloin', brand: null, category: 'Protein', calories_per_100g: 143, protein_per_100g: 22, carbs_per_100g: 0, fat_per_100g: 5.8, default_serving_g: 150, serving_label: null },
  { id: 'au_protein-powder', name: 'Whey Protein Powder', brand: null, category: 'Supplements', calories_per_100g: 400, protein_per_100g: 80, carbs_per_100g: 8, fat_per_100g: 5, default_serving_g: 30, serving_label: '1 scoop' },

  // ── Grains & Carbs ────────────────────────────────────────────────────────
  { id: 'au_white-rice', name: 'White Rice (cooked)', brand: null, category: 'Grains', calories_per_100g: 130, protein_per_100g: 2.7, carbs_per_100g: 28, fat_per_100g: 0.3, default_serving_g: 200, serving_label: '1 cup' },
  { id: 'au_brown-rice', name: 'Brown Rice (cooked)', brand: null, category: 'Grains', calories_per_100g: 112, protein_per_100g: 2.6, carbs_per_100g: 23, fat_per_100g: 0.9, default_serving_g: 200, serving_label: '1 cup' },
  { id: 'au_oats', name: 'Oats (rolled, dry)', brand: null, category: 'Grains', calories_per_100g: 389, protein_per_100g: 17, carbs_per_100g: 66, fat_per_100g: 7, default_serving_g: 80, serving_label: '1 cup' },
  { id: 'au_pasta-dry', name: 'Pasta (dry)', brand: null, category: 'Grains', calories_per_100g: 371, protein_per_100g: 13, carbs_per_100g: 74, fat_per_100g: 1.5, default_serving_g: 80, serving_label: null },
  { id: 'au_pasta-cooked', name: 'Pasta (cooked)', brand: null, category: 'Grains', calories_per_100g: 158, protein_per_100g: 5.8, carbs_per_100g: 31, fat_per_100g: 0.9, default_serving_g: 200, serving_label: '1 cup' },
  { id: 'au_sweet-potato', name: 'Sweet Potato (cooked)', brand: null, category: 'Vegetables', calories_per_100g: 90, protein_per_100g: 2, carbs_per_100g: 21, fat_per_100g: 0.1, default_serving_g: 150, serving_label: '1 medium' },
  { id: 'au_quinoa', name: 'Quinoa (cooked)', brand: null, category: 'Grains', calories_per_100g: 120, protein_per_100g: 4.4, carbs_per_100g: 22, fat_per_100g: 1.9, default_serving_g: 180, serving_label: '1 cup' },
  { id: 'au_couscous', name: 'Couscous (cooked)', brand: null, category: 'Grains', calories_per_100g: 112, protein_per_100g: 3.8, carbs_per_100g: 23, fat_per_100g: 0.2, default_serving_g: 180, serving_label: '1 cup' },
  { id: 'au_bread-white', name: 'Bread (white)', brand: null, category: 'Grains', calories_per_100g: 265, protein_per_100g: 9, carbs_per_100g: 50, fat_per_100g: 3.2, default_serving_g: 30, serving_label: '1 slice' },
  { id: 'au_bread-wholemeal', name: 'Bread (wholemeal)', brand: null, category: 'Grains', calories_per_100g: 247, protein_per_100g: 10, carbs_per_100g: 43, fat_per_100g: 3.3, default_serving_g: 30, serving_label: '1 slice' },
  { id: 'au_weet-bix', name: 'Weet-Bix', brand: 'Sanitarium', category: 'Cereals', calories_per_100g: 356, protein_per_100g: 10, carbs_per_100g: 69, fat_per_100g: 1.5, default_serving_g: 30, serving_label: '2 biscuits' },
  { id: 'au_vita-weats', name: 'Vita-Weats Original', brand: 'Arnott\'s', category: 'Crackers', calories_per_100g: 366, protein_per_100g: 10, carbs_per_100g: 71, fat_per_100g: 3, default_serving_g: 18, serving_label: '3 crackers' },
  { id: 'au_potato', name: 'Potato (boiled)', brand: null, category: 'Vegetables', calories_per_100g: 87, protein_per_100g: 1.9, carbs_per_100g: 20, fat_per_100g: 0.1, default_serving_g: 150, serving_label: '1 medium' },

  // ── Vegetables ────────────────────────────────────────────────────────────
  { id: 'au_broccoli', name: 'Broccoli', brand: null, category: 'Vegetables', calories_per_100g: 34, protein_per_100g: 2.8, carbs_per_100g: 7, fat_per_100g: 0.4, default_serving_g: 100, serving_label: '1 cup' },
  { id: 'au_spinach', name: 'Spinach (raw)', brand: null, category: 'Vegetables', calories_per_100g: 23, protein_per_100g: 2.9, carbs_per_100g: 3.6, fat_per_100g: 0.4, default_serving_g: 60, serving_label: '2 cups' },
  { id: 'au_carrots', name: 'Carrots', brand: null, category: 'Vegetables', calories_per_100g: 41, protein_per_100g: 0.9, carbs_per_100g: 10, fat_per_100g: 0.2, default_serving_g: 80, serving_label: '1 medium' },
  { id: 'au_zucchini', name: 'Zucchini', brand: null, category: 'Vegetables', calories_per_100g: 17, protein_per_100g: 1.2, carbs_per_100g: 3.1, fat_per_100g: 0.3, default_serving_g: 100, serving_label: null },
  { id: 'au_capsicum', name: 'Capsicum (red)', brand: null, category: 'Vegetables', calories_per_100g: 31, protein_per_100g: 1, carbs_per_100g: 6, fat_per_100g: 0.3, default_serving_g: 100, serving_label: '1 medium' },
  { id: 'au_cucumber', name: 'Cucumber', brand: null, category: 'Vegetables', calories_per_100g: 15, protein_per_100g: 0.7, carbs_per_100g: 3.6, fat_per_100g: 0.1, default_serving_g: 100, serving_label: null },
  { id: 'au_mushrooms', name: 'Mushrooms (button)', brand: null, category: 'Vegetables', calories_per_100g: 22, protein_per_100g: 3.1, carbs_per_100g: 3.3, fat_per_100g: 0.3, default_serving_g: 100, serving_label: null },
  { id: 'au_tomato', name: 'Tomato', brand: null, category: 'Vegetables', calories_per_100g: 18, protein_per_100g: 0.9, carbs_per_100g: 3.9, fat_per_100g: 0.2, default_serving_g: 120, serving_label: '1 medium' },
  { id: 'au_corn', name: 'Corn (sweet, cooked)', brand: null, category: 'Vegetables', calories_per_100g: 96, protein_per_100g: 3.4, carbs_per_100g: 21, fat_per_100g: 1.5, default_serving_g: 150, serving_label: '1 cob' },

  // ── Fruits ────────────────────────────────────────────────────────────────
  { id: 'au_banana', name: 'Banana', brand: null, category: 'Fruit', calories_per_100g: 89, protein_per_100g: 1.1, carbs_per_100g: 23, fat_per_100g: 0.3, default_serving_g: 120, serving_label: '1 medium' },
  { id: 'au_apple', name: 'Apple', brand: null, category: 'Fruit', calories_per_100g: 52, protein_per_100g: 0.3, carbs_per_100g: 14, fat_per_100g: 0.2, default_serving_g: 180, serving_label: '1 medium' },
  { id: 'au_orange', name: 'Orange', brand: null, category: 'Fruit', calories_per_100g: 47, protein_per_100g: 0.9, carbs_per_100g: 12, fat_per_100g: 0.1, default_serving_g: 130, serving_label: '1 medium' },
  { id: 'au_mango', name: 'Mango', brand: null, category: 'Fruit', calories_per_100g: 60, protein_per_100g: 0.8, carbs_per_100g: 15, fat_per_100g: 0.4, default_serving_g: 200, serving_label: '1 mango' },
  { id: 'au_strawberries', name: 'Strawberries', brand: null, category: 'Fruit', calories_per_100g: 32, protein_per_100g: 0.7, carbs_per_100g: 7.7, fat_per_100g: 0.3, default_serving_g: 150, serving_label: '1 cup' },
  { id: 'au_blueberries', name: 'Blueberries', brand: null, category: 'Fruit', calories_per_100g: 57, protein_per_100g: 0.7, carbs_per_100g: 14, fat_per_100g: 0.3, default_serving_g: 150, serving_label: '1 cup' },
  { id: 'au_watermelon', name: 'Watermelon', brand: null, category: 'Fruit', calories_per_100g: 30, protein_per_100g: 0.6, carbs_per_100g: 7.6, fat_per_100g: 0.2, default_serving_g: 200, serving_label: '1 wedge' },
  { id: 'au_grapes', name: 'Grapes (red)', brand: null, category: 'Fruit', calories_per_100g: 67, protein_per_100g: 0.6, carbs_per_100g: 17, fat_per_100g: 0.4, default_serving_g: 150, serving_label: '1 cup' },

  // ── Dairy ─────────────────────────────────────────────────────────────────
  { id: 'au_greek-yoghurt', name: 'Greek Yoghurt (plain)', brand: null, category: 'Dairy', calories_per_100g: 97, protein_per_100g: 9, carbs_per_100g: 3.6, fat_per_100g: 5, default_serving_g: 170, serving_label: '¾ cup' },
  { id: 'au_greek-yoghurt-low-fat', name: 'Greek Yoghurt (low fat)', brand: null, category: 'Dairy', calories_per_100g: 59, protein_per_100g: 10, carbs_per_100g: 3.6, fat_per_100g: 0.4, default_serving_g: 170, serving_label: '¾ cup' },
  { id: 'au_milk-full', name: 'Milk (full fat)', brand: null, category: 'Dairy', calories_per_100g: 61, protein_per_100g: 3.2, carbs_per_100g: 4.8, fat_per_100g: 3.3, default_serving_g: 250, serving_label: '1 glass' },
  { id: 'au_milk-skim', name: 'Milk (skim)', brand: null, category: 'Dairy', calories_per_100g: 35, protein_per_100g: 3.5, carbs_per_100g: 5, fat_per_100g: 0.1, default_serving_g: 250, serving_label: '1 glass' },
  { id: 'au_cheddar', name: 'Cheese (cheddar)', brand: null, category: 'Dairy', calories_per_100g: 402, protein_per_100g: 25, carbs_per_100g: 1.3, fat_per_100g: 33, default_serving_g: 30, serving_label: '1 slice' },
  { id: 'au_cottage-cheese', name: 'Cottage Cheese (low fat)', brand: null, category: 'Dairy', calories_per_100g: 72, protein_per_100g: 12.4, carbs_per_100g: 2.7, fat_per_100g: 1, default_serving_g: 150, serving_label: null },
  { id: 'au_cream-cheese', name: 'Cream Cheese', brand: null, category: 'Dairy', calories_per_100g: 342, protein_per_100g: 6, carbs_per_100g: 3.4, fat_per_100g: 34, default_serving_g: 30, serving_label: '2 tbsp' },

  // ── Fats & Oils ───────────────────────────────────────────────────────────
  { id: 'au_avocado', name: 'Avocado', brand: null, category: 'Fats', calories_per_100g: 160, protein_per_100g: 2, carbs_per_100g: 9, fat_per_100g: 15, default_serving_g: 100, serving_label: '½ avocado' },
  { id: 'au_olive-oil', name: 'Olive Oil', brand: null, category: 'Fats', calories_per_100g: 884, protein_per_100g: 0, carbs_per_100g: 0, fat_per_100g: 100, default_serving_g: 14, serving_label: '1 tbsp' },
  { id: 'au_peanut-butter', name: 'Peanut Butter', brand: null, category: 'Fats', calories_per_100g: 588, protein_per_100g: 25, carbs_per_100g: 20, fat_per_100g: 50, default_serving_g: 32, serving_label: '2 tbsp' },
  { id: 'au_almonds', name: 'Almonds', brand: null, category: 'Nuts', calories_per_100g: 579, protein_per_100g: 21, carbs_per_100g: 22, fat_per_100g: 50, default_serving_g: 30, serving_label: '23 almonds' },
  { id: 'au_walnuts', name: 'Walnuts', brand: null, category: 'Nuts', calories_per_100g: 654, protein_per_100g: 15, carbs_per_100g: 14, fat_per_100g: 65, default_serving_g: 30, serving_label: '7 halves' },
  { id: 'au_cashews', name: 'Cashews', brand: null, category: 'Nuts', calories_per_100g: 553, protein_per_100g: 18, carbs_per_100g: 30, fat_per_100g: 44, default_serving_g: 30, serving_label: '18 cashews' },

  // ── Legumes ───────────────────────────────────────────────────────────────
  { id: 'au_kidney-beans', name: 'Kidney Beans (cooked)', brand: null, category: 'Legumes', calories_per_100g: 127, protein_per_100g: 8.7, carbs_per_100g: 23, fat_per_100g: 0.5, default_serving_g: 130, serving_label: '½ cup' },
  { id: 'au_lentils', name: 'Lentils (cooked)', brand: null, category: 'Legumes', calories_per_100g: 116, protein_per_100g: 9, carbs_per_100g: 20, fat_per_100g: 0.4, default_serving_g: 130, serving_label: '½ cup' },
  { id: 'au_chickpeas', name: 'Chickpeas (cooked)', brand: null, category: 'Legumes', calories_per_100g: 164, protein_per_100g: 8.9, carbs_per_100g: 27, fat_per_100g: 2.6, default_serving_g: 130, serving_label: '½ cup' },

  // ── Australian Pantry Staples ──────────────────────────────────────────────
  { id: 'au_vegemite', name: 'Vegemite', brand: 'Bega', category: 'Spreads', calories_per_100g: 185, protein_per_100g: 27, carbs_per_100g: 19, fat_per_100g: 1, default_serving_g: 5, serving_label: '1 tsp' },
  { id: 'au_tim-tams', name: 'Tim Tams (Original)', brand: 'Arnott\'s', category: 'Snacks', calories_per_100g: 490, protein_per_100g: 5.7, carbs_per_100g: 64, fat_per_100g: 24, default_serving_g: 31, serving_label: '2 biscuits' },
  { id: 'au_up-and-go', name: 'Up&Go Energize', brand: 'Sanitarium', category: 'Drinks', calories_per_100g: 104, protein_per_100g: 6, carbs_per_100g: 16.8, fat_per_100g: 1.6, default_serving_g: 250, serving_label: '1 carton' },
  { id: 'au_shapes-bbq', name: 'Shapes (BBQ)', brand: 'Arnott\'s', category: 'Snacks', calories_per_100g: 508, protein_per_100g: 7.2, carbs_per_100g: 60, fat_per_100g: 27, default_serving_g: 25, serving_label: '1 serve' },
  { id: 'au_honey', name: 'Honey', brand: null, category: 'Sweeteners', calories_per_100g: 304, protein_per_100g: 0.3, carbs_per_100g: 82, fat_per_100g: 0, default_serving_g: 21, serving_label: '1 tbsp' },

  // ── Treats & Other ────────────────────────────────────────────────────────
  { id: 'au_dark-chocolate', name: 'Dark Chocolate (70%+)', brand: null, category: 'Treats', calories_per_100g: 598, protein_per_100g: 7, carbs_per_100g: 46, fat_per_100g: 43, default_serving_g: 30, serving_label: '2 squares' },
  { id: 'au_ice-cream', name: 'Ice Cream (vanilla)', brand: null, category: 'Treats', calories_per_100g: 207, protein_per_100g: 3.5, carbs_per_100g: 24, fat_per_100g: 11, default_serving_g: 100, serving_label: '2 scoops' },
  { id: 'au_orange-juice', name: 'Orange Juice (fresh)', brand: null, category: 'Drinks', calories_per_100g: 45, protein_per_100g: 0.7, carbs_per_100g: 10.5, fat_per_100g: 0.2, default_serving_g: 250, serving_label: '1 glass' },
]

// AU/US spelling variants — kept in sync with the same list in the add-food screens.
const LOCAL_SEARCH_SYNONYMS: Record<string, string[]> = {
  yogurt: ['yogurt', 'yoghurt'],
  yoghurt: ['yogurt', 'yoghurt'],
}

export function searchLocalFoods(term: string): LocalFood[] {
  const words = term.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  return AUSTRALIAN_FOODS.filter(f => {
    const haystack = `${f.name} ${f.category} ${f.brand ?? ''}`.toLowerCase()
    return words.every(word => {
      const variants = LOCAL_SEARCH_SYNONYMS[word] ?? [word]
      return variants.some(v => haystack.includes(v))
    })
  }).slice(0, 20)
}
