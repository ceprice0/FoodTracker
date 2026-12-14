export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks'

export interface Nutrition {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface FoodProduct extends Nutrition {
  id: string
  name: string
  brand?: string
  barcode?: string
  servingLabel?: string
  source: 'off' | 'manual' | 'scanned'
  favourite?: boolean
  lastUsed?: string
  uses?: number
  state?: 'cooked' | 'uncooked'
}

export interface DiaryEntry {
  id: string
  date: string
  meal: MealType
  productId: string
  name: string
  brand?: string
  quantity: number
  per100: Nutrition
  state?: 'cooked' | 'uncooked'
}

export interface RecipeIngredient {
  productId: string
  name: string
  quantity: number
  per100?: Partial<Nutrition>
}

export interface Meal {
  id: string
  name: string
  ingredients: RecipeIngredient[]
  lastUsed?: string
  uses?: number
}

export interface WeighIn {
  date: string
  kg: number
}

export interface Targets {
  calories: number
  protein: number
  carbs?: number
  fat?: number
}

export interface AppSettings {
  calorieTarget: number
  proteinTarget: number
  weightUnit: 'kg' | 'lb'
  reminderTime: string
  notifications: boolean
  healthEnabled: boolean
  hevyEnabled: boolean
  offEnabled: boolean
}
