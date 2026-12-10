import muesli from '../assets/illustrations/muesli.webp'
import daal from '../assets/illustrations/daal.webp'
import oats from '../assets/illustrations/oats.webp'
import toast from '../assets/illustrations/toast.webp'
import omelette from '../assets/illustrations/omelette.webp'
import chai from '../assets/illustrations/chai.webp'

// To change a food's calories, edit it here. Old logs keep the kcal they were saved with.
export const FOODS = [
  { key: 'muesli', name: 'Protein muesli + milk', kcal: 350, img: muesli, tint: 'lavender' },
  { key: 'daal', name: 'Daal chawal', kcal: 350, img: daal, tint: 'butter' },
  { key: 'oats', name: 'Protein oats', kcal: 370, img: oats, tint: 'blush' },
  { key: 'toast', name: 'Toast', kcal: 250, img: toast, tint: 'sky' },
  { key: 'omelette', name: 'Omelette / Bhurji', kcal: 300, img: omelette, tint: 'lilac' },
  { key: 'chai', name: 'Sugar-free milk chai', kcal: 70, img: chai, tint: 'chai' }
]

// The staple foods with any name/kcal changes from Settings applied.
// overrides looks like: { daal: { name: 'Daal chawal', kcal: 380 }, ... }
export function getFoods(overrides = {}) {
  return FOODS.map((f) => ({ ...f, ...(overrides?.[f.key] ?? {}) }))
}
