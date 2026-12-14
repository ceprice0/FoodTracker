import { describe, expect, it } from 'vitest'
import { calculateEntry, calculateRecipe, sumEntries } from './calculations'
import type { DiaryEntry } from './types'

describe('nutrition calculations', () => {
  it('calculates all nutrients from per-100g values', () => {
    expect(calculateEntry({ calories: 150, protein: 20, carbs: 10, fat: 5 }, 200)).toEqual({
      calories: 300,
      protein: 40,
      carbs: 20,
      fat: 10,
    })
  })

  it('supports decimal quantities without premature rounding', () => {
    expect(calculateEntry({ calories: 123.45, protein: 12.35, carbs: 24.75, fat: 3.25 }, 60.2).calories).toBeCloseTo(74.3169, 5)
  })

  it('sums a daily diary accurately', () => {
    const entries: DiaryEntry[] = [
      { id: '1', date: '2026-12-14', meal: 'Breakfast', productId: 'a', name: 'A', quantity: 100, per100: { calories: 100, protein: 10, carbs: 20, fat: 5 } },
      { id: '2', date: '2026-12-14', meal: 'Lunch', productId: 'b', name: 'B', quantity: 50, per100: { calories: 200, protein: 20, carbs: 10, fat: 8 } },
    ]
    expect(sumEntries(entries)).toEqual({ calories: 200, protein: 20, carbs: 25, fat: 9 })
  })

  it('calculates recipe totals and per gram values', () => {
    const recipe = calculateRecipe([
      { productId: 'oats', name: 'Oats', quantity: 60, per100: { calories: 389, protein: 16.9, carbs: 66.3, fat: 6.9 } },
      { productId: 'milk', name: 'Milk', quantity: 180, per100: { calories: 46, protein: 3.4, carbs: 4.7, fat: 1.7 } },
    ])
    expect(recipe.totalWeight).toBe(240)
    expect(recipe.totals.calories).toBeCloseTo(316.2, 5)
    expect(recipe.perGram.calories).toBeCloseTo(1.3175, 4)
  })
})
