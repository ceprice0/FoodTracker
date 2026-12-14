import type { AppSettings, DiaryEntry, FoodProduct, Meal, WeighIn } from './types'
import { openDB } from 'idb'

export interface AppData {
  version: number
  products: FoodProduct[]
  entries: DiaryEntry[]
  meals: Meal[]
  weighIns: WeighIn[]
  settings: AppSettings
}

const LEGACY_KEY = 'forge-nutrition-data-v1'
const DB_NAME = 'my-fitness-tracker'
const DB_VERSION = 1
const DATA_KEY = 'app-data'

export const todayKey = (date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const database = openDB(DB_NAME, DB_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains('records')) db.createObjectStore('records')
  },
})

const starterMeal: Meal = {
  id: 'starter-overnight-oats',
  name: 'Overnight oats',
  ingredients: [
    { productId: 'starter-oats', name: 'Oats', quantity: 60 },
    { productId: 'starter-milk', name: 'Semi-skimmed milk', quantity: 180 },
    { productId: 'starter-protein', name: 'Protein powder', quantity: 30 },
  ],
  uses: 0,
}

const defaults: AppData = {
  version: 1,
  products: [],
  entries: [],
  meals: [starterMeal],
  weighIns: [],
  settings: {
    calorieTarget: 2800,
    proteinTarget: 160,
    weightUnit: 'kg',
    reminderTime: '07:30',
    notifications: false,
    healthEnabled: false,
    hevyEnabled: false,
    offEnabled: true,
  },
}

const isAppData = (value: unknown): value is AppData => {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<AppData>
  const settings = candidate.settings
  const validNutrition = (nutrition: unknown) =>
    Boolean(nutrition) && typeof nutrition === 'object' &&
    ['calories', 'protein', 'carbs', 'fat'].every((key) => {
      const amount = (nutrition as Record<string, unknown>)[key]
      return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0
    })
  return candidate.version === 1 &&
    Array.isArray(candidate.products) &&
    Array.isArray(candidate.entries) &&
    Array.isArray(candidate.meals) &&
    Array.isArray(candidate.weighIns) &&
    candidate.products.every((product) =>
      typeof product.id === 'string' && typeof product.name === 'string' &&
      validNutrition(product) && ['manual', 'off', 'scanned'].includes(product.source),
    ) &&
    candidate.entries.every((entry) =>
      typeof entry.id === 'string' && typeof entry.date === 'string' &&
      typeof entry.quantity === 'number' && Number.isFinite(entry.quantity) &&
      entry.quantity > 0 && validNutrition(entry.per100),
    ) &&
    candidate.meals.every((meal) =>
      typeof meal.id === 'string' && typeof meal.name === 'string' &&
      Array.isArray(meal.ingredients) && meal.ingredients.every((ingredient) =>
        typeof ingredient.quantity === 'number' && Number.isFinite(ingredient.quantity) &&
          ingredient.quantity > 0 && (ingredient.per100 === undefined ||
            Object.values(ingredient.per100).every((amount) =>
              typeof amount === 'number' && Number.isFinite(amount) && amount >= 0)),
      ),
    ) &&
    settings !== undefined &&
    typeof settings.calorieTarget === 'number' && settings.calorieTarget > 0 &&
    typeof settings.proteinTarget === 'number' && settings.proteinTarget > 0
}

export const validateAppData = (value: unknown): value is AppData => isAppData(value)

export const loadData = async (): Promise<AppData> => {
  const db = await database
  const stored = await db.get('records', DATA_KEY)
  if (stored !== undefined) {
    if (!isAppData(stored)) throw new Error('Saved app data is invalid. Restore a valid backup to continue.')
    return stored
  }

  const legacy = typeof localStorage === 'undefined' ? null : localStorage.getItem(LEGACY_KEY)
  const initial = legacy ? JSON.parse(legacy) as unknown : structuredClone(defaults)
  if (!isAppData(initial)) throw new Error('Existing saved data could not be migrated. Export or restore a valid backup.')
  await db.put('records', initial, DATA_KEY)
  return initial
}

export const saveData = async (data: AppData) => {
  const db = await database
  await db.put('records', data, DATA_KEY)
}
