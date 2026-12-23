// Drinks: optional, logged after "Had one". Each drink is saved as a food entry
// (food_key 'drink_…'), so its calories count in the ring, the weekly budget and Trends.
// Calories per drink can be changed in the drinks sheet; they're kept in settings.food_overrides.

export const DRINKS = [
  { key: 'drink_beer', name: 'Beer', hint: 'bottle or pint', kcal: 270 },
  { key: 'drink_wine', name: 'Wine', hint: 'a glass', kcal: 125 },
  { key: 'drink_peg', name: 'Peg', hint: '30 ml whisky, vodka, rum', kcal: 70 },
  { key: 'drink_peg_mixer', name: 'Peg + mixer', hint: 'with cola, juice, tonic', kcal: 150 },
  { key: 'drink_cocktail', name: 'Cocktail', hint: 'or a breezer', kcal: 220 }
]

export const isDrink = (log) => log.food_key?.startsWith('drink_')

export function getDrinks(overrides = {}) {
  return DRINKS.map((d) => ({ ...d, ...(overrides?.[d.key] ?? {}) }))
}

// "2 beers · 540 kcal" style summary for a day's food logs
export function drinkSummary(dayLogs) {
  const drinks = dayLogs.filter(isDrink)
  return { count: drinks.length, kcal: drinks.reduce((s, d) => s + d.kcal, 0), logs: drinks }
}
