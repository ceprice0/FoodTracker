import type { DiaryEntry, Nutrition, RecipeIngredient } from './types'

const nutritionFields: (keyof Nutrition)[] = ['calories', 'protein', 'carbs', 'fat']

export const isCompleteNutrition = (nutrition: Partial<Nutrition> | undefined): nutrition is Nutrition =>
  nutritionFields.every((field) => typeof nutrition?.[field] === 'number' &&
    Number.isFinite(nutrition[field]) && nutrition[field]! >= 0)

export const calculateEntry = (per100: Nutrition, grams: number): Nutrition => {
  const factor = grams / 100
  return {
    calories: per100.calories * factor,
    protein: per100.protein * factor,
    carbs: per100.carbs * factor,
    fat: per100.fat * factor,
  }
}

export const sumEntries = (entries: DiaryEntry[]): Nutrition =>
  entries.reduce(
    (total, entry) => {
      const values = calculateEntry(entry.per100, entry.quantity)
      total.calories += values.calories
      total.protein += values.protein
      total.carbs += values.carbs
      total.fat += values.fat
      return total
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )

export const calculateRecipe = (ingredients: RecipeIngredient[]) => {
  const totalWeight = ingredients.reduce((sum, ingredient) => sum + ingredient.quantity, 0)
  const missingIngredients: string[] = []
  const totals = ingredients.reduce<Nutrition>(
    (total, ingredient) => {
      if (!isCompleteNutrition(ingredient.per100)) {
        missingIngredients.push(ingredient.name)
        return total
      }
      const values = calculateEntry(ingredient.per100, ingredient.quantity)
      total.calories += values.calories
      total.protein += values.protein
      total.carbs += values.carbs
      total.fat += values.fat
      return total
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
  const complete = missingIngredients.length === 0
  const perGram = totalWeight && complete
    ? {
        calories: totals.calories / totalWeight,
        protein: totals.protein / totalWeight,
        carbs: totals.carbs / totalWeight,
        fat: totals.fat / totalWeight,
      }
    : { calories: 0, protein: 0, carbs: 0, fat: 0 }
  return { totalWeight, totals, perGram, complete, missingIngredients }
}

export const formatNumber = (value: number, digits = 1) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value)
