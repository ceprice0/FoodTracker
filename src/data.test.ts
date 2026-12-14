import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { loadData, saveData } from './data'

describe('local IndexedDB persistence', () => {
  it('keeps tracker data after reload', async () => {
    const data = await loadData()
    data.entries.push({
      id: 'persist-test-entry',
      date: '2026-12-14',
      meal: 'Breakfast',
      productId: 'oats',
      name: 'Oats',
      quantity: 42.5,
      per100: { calories: 389, protein: 16.9, carbs: 66.3, fat: 6.9 },
    })
    await saveData(data)
    const reloaded = await loadData()
    expect(reloaded.entries.find((entry) => entry.id === 'persist-test-entry')?.quantity).toBe(42.5)
  })
})
