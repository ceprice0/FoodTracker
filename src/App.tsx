import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Barcode,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  HeartPulse,
  History,
  Home,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Utensils,
  Weight,
  X,
  Download,
  Upload,
} from 'lucide-react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { loadData, saveData, todayKey, validateAppData, type AppData } from './data'
import { calculateEntry, calculateRecipe, formatNumber, isCompleteNutrition, sumEntries } from './calculations'
import type { DiaryEntry, FoodProduct, Meal, MealType, Nutrition, WeighIn } from './types'
import './App.css'

const meals: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']

function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [storageError, setStorageError] = useState('')
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState('Home')
  const [selectedDate, setSelectedDate] = useState(todayKey())
  const [weighPrompt, setWeighPrompt] = useState(false)
  const [dismissedPromptDate, setDismissedPromptDate] = useState('')
  const [weightInput, setWeightInput] = useState('')
  const [toast, setToast] = useState('')
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    let active = true
    loadData().then((loaded) => {
      if (active) {
        setData(loaded)
        setReady(true)
      }
    }).catch((error: unknown) => {
      if (active) {
        setStorageError(error instanceof Error ? error.message : 'Local data could not be loaded.')
        setReady(true)
      }
    })
    return () => { active = false }
  }, [])
  useEffect(() => {
    const updateStatus = () => setOnline(navigator.onLine)
    window.addEventListener('online', updateStatus)
    window.addEventListener('offline', updateStatus)
    return () => {
      window.removeEventListener('online', updateStatus)
      window.removeEventListener('offline', updateStatus)
    }
  }, [])
  useEffect(() => {
    if (!data || !ready || storageError) return
    saveData(data).catch((error: unknown) => setStorageError(error instanceof Error ? error.message : 'Changes could not be saved locally.'))
  }, [data, ready, storageError])
  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2600)
  }

  if (!ready) return <div className="app-shell app-loading">Loading your tracker…</div>
  if (!data) return <div className="app-shell storage-error"><h1>Local data unavailable</h1><p>{storageError}</p><p>Your saved data was not replaced. Try refreshing or restoring a backup.</p></div>

  const today = todayKey()
  const showWeighPrompt = weighPrompt ||
    (!data.weighIns.some((item) => item.date === today) &&
      dismissedPromptDate !== today &&
      sessionStorage.getItem(`weigh-prompt-skipped-${today}`) !== 'true')
  const entries = data.entries.filter((entry) => entry.date === selectedDate)
  const totals = sumEntries(entries)

  const setAndSave = (updater: (current: AppData) => AppData) => setData((current) => current ? updater(current) : current)

  const addEntry = (product: FoodProduct, quantity: number, meal: MealType, state?: 'cooked' | 'uncooked') => {
    if (quantity <= 0) {
      notify('Quantity must be greater than zero')
      return
    }
    const entry: DiaryEntry = {
      id: crypto.randomUUID(),
      date: selectedDate,
      meal,
      productId: product.id,
      name: product.name,
      brand: product.brand,
      quantity,
      per100: { calories: product.calories, protein: product.protein, carbs: product.carbs, fat: product.fat },
      state,
    }
    setAndSave((current) => ({
      ...current,
      entries: [...current.entries, entry],
      products: [
        { ...product, lastUsed: selectedDate, uses: (current.products.find((item) => item.id === product.id)?.uses ?? 0) + 1 },
        ...current.products.filter((item) => item.id !== product.id),
      ],
    }))
    notify(`${product.name} added`)
  }

  const updateEntry = (id: string, quantity: number) => {
    if (quantity <= 0) return
    setAndSave((current) => ({ ...current, entries: current.entries.map((entry) => entry.id === id ? { ...entry, quantity } : entry) }))
  }

  const deleteEntry = (id: string) => setAndSave((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== id) }))

  const moveEntry = (id: string, meal: MealType) => setAndSave((current) => ({ ...current, entries: current.entries.map((entry) => entry.id === id ? { ...entry, meal } : entry) }))

  const saveWeighIn = () => {
    const kg = Number(weightInput)
    if (!Number.isFinite(kg) || kg <= 0) {
      notify('Enter a valid weight')
      return
    }
    const existing = data.weighIns.some((item) => item.date === todayKey())
    if (existing && !window.confirm('Replace today’s saved weigh-in with this value?')) return
    setAndSave((current) => ({
      ...current,
      weighIns: [...current.weighIns.filter((item) => item.date !== todayKey()), { date: todayKey(), kg }],
    }))
    setWeighPrompt(false)
    notify('Weigh-in saved')
  }

  return (
    <div className="app-shell">
      <main className="content">
        {!online && <div className="offline-banner" role="status">Offline · your saved diary is available on this device</div>}
        {storageError && <div className="storage-warning" role="alert">{storageError}</div>}
        {tab === 'Home' && (
          <HomeScreen
            date={selectedDate}
            setDate={setSelectedDate}
            entries={entries}
            totals={totals}
            targets={data.settings}
            weighIn={data.weighIns.find((item) => item.date === selectedDate)}
            onAdd={() => setTab('Add Food')}
            onTraining={() => setTab('Training')}
            onWeigh={() => {
              setWeightInput(data.weighIns.find((item) => item.date === todayKey())?.kg.toString() ?? '')
              setWeighPrompt(true)
            }}
            onUpdate={updateEntry}
            onDelete={deleteEntry}
            onMove={moveEntry}
          />
        )}
        {tab === 'Add Food' && (
          <AddFoodScreen
            data={data}
            date={selectedDate}
            onChange={setAndSave}
            onAdd={addEntry}
            notify={notify}
          />
        )}
        {tab === 'Progress' && <ProgressScreen data={data} />}
        {tab === 'History' && (
          <HistoryScreen
            data={data}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            setTab={setTab}
            setAndSave={setAndSave}
            notify={notify}
          />
        )}
        {tab === 'Training' && <TrainingScreen />}
        {tab === 'Settings' && <SettingsScreen data={data} setAndSave={setAndSave} notify={notify} />}
      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">
        {[
          ['Home', Home],
          ['Add Food', Plus],
          ['Progress', HeartPulse],
          ['History', History],
          ['Settings', Settings],
        ].map(([label, Icon]) => {
          const NavIcon = Icon as typeof Home
          return (
            <button key={label as string} className={tab === label ? 'nav-item active' : 'nav-item'} onClick={() => setTab(label as string)}>
              <NavIcon size={21} />
              <span>{label as string}</span>
            </button>
          )
        })}
      </nav>

      {showWeighPrompt && (
        <div className="modal-backdrop">
          <div className="weigh-modal">
            <div className="modal-icon"><Weight size={24} /></div>
            <h2>{data.weighIns.some((item) => item.date === todayKey()) ? 'Update today’s weigh-in?' : 'Good morning! How much do you weigh today?'}</h2>
            <div className="weight-input-wrap">
              <input
                autoFocus
                inputMode="decimal"
                value={weightInput}
                onChange={(event) => setWeightInput(event.target.value)}
                placeholder="60.2"
              />
              <span>kg</span>
            </div>
            <button className="primary-button" onClick={saveWeighIn}>{data.weighIns.some((item) => item.date === todayKey()) ? 'Update weigh-in' : 'Save weigh-in'}</button>
            <button
              className="text-button"
              onClick={() => {
                sessionStorage.setItem(`weigh-prompt-skipped-${todayKey()}`, 'true')
                setDismissedPromptDate(todayKey())
                setWeighPrompt(false)
              }}
            >
              Skip for now
            </button>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function ProgressRing({ consumed, target, color }: { consumed: number; target: number; color: string }) {
  const percent = target > 0 ? Math.min(consumed / target, 1) : 0
  return (
    <div className="progress-ring" style={{ '--progress': `${percent * 360}deg`, '--ring': color } as CSSProperties}>
      <div className="ring-center"><strong>{Math.round(consumed)}</strong><span>{target ? `/ ${formatNumber(target, 0)}` : 'consumed'}</span></div>
    </div>
  )
}

interface HomeProps {
  date: string
  setDate: (date: string) => void
  entries: DiaryEntry[]
  totals: Nutrition
  targets: AppData['settings']
  weighIn?: WeighIn
  onAdd: () => void
  onTraining: () => void
  onWeigh: () => void
  onUpdate: (id: string, quantity: number) => void
  onDelete: (id: string) => void
  onMove: (id: string, meal: MealType) => void
}

function HomeScreen({ date, setDate, entries, totals, targets, weighIn, onAdd, onTraining, onWeigh, onUpdate, onDelete, onMove }: HomeProps) {
  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
  return (
    <div className="screen">
      <header className="page-header">
        <div>
          <p className="eyebrow">TODAY</p>
          <h1>{dateLabel}</h1>
        </div>
        <input className="date-picker" type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Diary date" />
      </header>

      <section className="dashboard-grid">
        <div className="card calorie-card">
          <div className="card-label"><span>Calories</span><span>{formatNumber(totals.calories, 0)} kcal</span></div>
          <ProgressRing consumed={totals.calories} target={targets.calorieTarget} color="#a9ff8f" />
          <div className="metric-row">
            <div><strong>{formatNumber(Math.max(targets.calorieTarget - totals.calories, 0), 0)}</strong><span>remaining</span></div>
            <div><strong>{formatNumber(totals.carbs, 0)}g</strong><span>carbs</span></div>
            <div><strong>{formatNumber(totals.fat, 0)}g</strong><span>fat</span></div>
          </div>
        </div>
        <div className="card protein-card">
          <div className="card-label"><span>Protein</span><span>{formatNumber(totals.protein, 1)}g</span></div>
          <div className="protein-bar"><div style={{ width: `${Math.min(totals.protein / targets.proteinTarget * 100, 100)}%` }} /></div>
          <div className="protein-values">
            <strong>{formatNumber(Math.max(targets.proteinTarget - totals.protein, 0), 1)}g</strong>
            <span>remaining of {targets.proteinTarget}g</span>
          </div>
        </div>
      </section>

      <div className="quick-grid">
        <button className="quick-card" onClick={onTraining}><Dumbbell size={20} /><div><span>Training</span><strong>No workout synced</strong></div><ChevronRight size={18} /></button>
        <button className="quick-card" onClick={onWeigh}><Weight size={20} /><div><span>Bodyweight</span><strong>{weighIn ? `${weighIn.kg} kg` : 'Log today’s weight'}</strong></div><ChevronRight size={18} /></button>
      </div>

      <button className="primary-button add-food-button" onClick={onAdd}><Plus size={20} /> Add food</button>

      <div className="meal-list">
        {meals.map((meal) => {
          const mealEntries = entries.filter((entry) => entry.meal === meal)
          const mealTotals = sumEntries(mealEntries)
          return (
            <section className="meal-section" key={meal}>
              <div className="section-heading">
                <h2>{meal}</h2>
                <strong>{formatNumber(mealTotals.calories, 0)} kcal</strong>
              </div>
              {mealEntries.length === 0 ? (
                <button className="empty-meal" onClick={onAdd}><Plus size={16} /> Add food</button>
              ) : mealEntries.map((entry) => (
                <div className="food-row" key={entry.id}>
                  <div className="food-icon"><Utensils size={17} /></div>
                  <div className="food-info">
                    <strong>{entry.name}</strong>
                    <span>{entry.brand ? `${entry.brand} · ` : ''}{formatNumber(entry.quantity, 1)}g{entry.state ? ` · ${entry.state}` : ''}</span>
                  </div>
                  <div className="food-metrics">
                    <strong>{formatNumber(calculateEntry(entry.per100, entry.quantity).calories, 0)}</strong>
                    <span>kcal</span>
                  </div>
                  <select className="move-select" value={entry.meal} onChange={(event) => onMove(entry.id, event.target.value as MealType)} aria-label={`Move ${entry.name}`}>
                    {meals.map((item) => <option key={item}>{item}</option>)}
                  </select>
                  <input className="quantity-input" type="number" min="1" step="0.1" value={entry.quantity} onChange={(event) => onUpdate(entry.id, Number(event.target.value))} aria-label={`Quantity for ${entry.name}`} />
                  <button className="icon-button" onClick={() => onDelete(entry.id)} aria-label={`Delete ${entry.name}`}><Trash2 size={16} /></button>
                </div>
              ))}
            </section>
          )
        })}
      </div>
    </div>
  )
}

interface AddFoodProps {
  data: AppData
  date: string
  onChange: (updater: (current: AppData) => AppData) => void
  onAdd: (product: FoodProduct, quantity: number, meal: MealType, state?: 'cooked' | 'uncooked') => void
  notify: (message: string) => void
}

function AddFoodScreen({ data, date, onChange, onAdd, notify }: AddFoodProps) {
  const [mode, setMode] = useState<'Search' | 'Barcode' | 'Manual' | 'Meals'>('Search')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FoodProduct[]>([])
  const [loading, setLoading] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [selected, setSelected] = useState<FoodProduct | null>(null)
  const [quantity, setQuantity] = useState('100')
  const [meal, setMeal] = useState<MealType>('Breakfast')
  const [state, setState] = useState<'cooked' | 'uncooked'>('uncooked')
  const [manual, setManual] = useState({ name: '', brand: '', calories: '', protein: '', carbs: '', fat: '' })
  const [recipeName, setRecipeName] = useState('')
  const [recipeProductId, setRecipeProductId] = useState('')
  const [recipeGrams, setRecipeGrams] = useState('100')
  const [recipeIngredients, setRecipeIngredients] = useState<Meal['ingredients']>([])
  const savedProducts = [...data.products].sort((a, b) =>
    Number(Boolean(b.favourite)) - Number(Boolean(a.favourite)) ||
    (b.lastUsed ?? '').localeCompare(a.lastUsed ?? ''),
  )

  const toggleFavourite = (product: FoodProduct) => onChange((current) => ({
    ...current,
    products: current.products.map((item) => item.id === product.id ? { ...item, favourite: !item.favourite } : item),
  }))

  const search = async () => {
    const term = query.trim()
    if (!term) return
    if (!data.settings.offEnabled) {
      setResults(savedProducts.filter((item) => item.name.toLowerCase().includes(term.toLowerCase())))
      return
    }
    setLoading(true)
    try {
      const response = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&action=process&json=1&page_size=20`)
      if (!response.ok) throw new Error('Food database unavailable')
      const json = await response.json()
      const found: FoodProduct[] = (json.products ?? [])
        .map((item: any) => {
          const n = item.nutriments ?? {}
          if (n['energy-kcal_100g'] == null || n.proteins_100g == null || n.carbohydrates_100g == null || n.fat_100g == null) return null
          return {
            id: item.code ? `off-${item.code}` : crypto.randomUUID(),
            name: item.product_name?.trim() || 'Unknown product',
            brand: item.brands?.split(',')[0]?.trim(),
            barcode: item.code,
            calories: Number(n['energy-kcal_100g']),
            protein: Number(n.proteins_100g),
            carbs: Number(n.carbohydrates_100g),
            fat: Number(n.fat_100g),
            servingLabel: item.serving_size,
            source: 'off' as const,
          }
        })
        .filter(Boolean) as FoodProduct[]
      setResults([...found, ...savedProducts.filter((item) => item.name.toLowerCase().includes(term.toLowerCase()))])
      if (!found.length) notify('No verified products found; try manual entry')
    } catch {
      setResults(savedProducts.filter((item) => item.name.toLowerCase().includes(term.toLowerCase())))
      notify('Online search unavailable. Saved foods are still available.')
    } finally {
      setLoading(false)
    }
  }

  const lookupBarcode = async (barcode: string) => {
    try {
      setLoading(true)
      const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`)
      if (!response.ok) throw new Error('Lookup failed')
      const json = await response.json()
      if (!json.product) {
        notify('Product not found. You can add it manually.')
        setMode('Manual')
        return
      }
      const n = json.product.nutriments ?? {}
      if (n['energy-kcal_100g'] == null || n.proteins_100g == null || n.carbohydrates_100g == null || n.fat_100g == null) {
        notify('This product is missing verified nutrition values. Enter the label values manually.')
        setMode('Manual')
        return
      }
      const product: FoodProduct = {
        id: `scanned-${barcode}`,
        barcode,
        name: json.product.product_name || 'Scanned product',
        brand: json.product.brands,
        servingLabel: json.product.serving_size,
        calories: Number(n['energy-kcal_100g']),
        protein: Number(n.proteins_100g),
        carbs: Number(n.carbohydrates_100g),
        fat: Number(n.fat_100g),
        source: 'scanned',
      }
      setSelected(product)
      onChange((current) => ({ ...current, products: [product, ...current.products.filter((item) => item.id !== product.id)] }))
    } catch {
      notify('Food database lookup failed. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const scan = () => setScanning(true)

  const saveManual = () => {
    const rawValues = [manual.calories, manual.protein, manual.carbs, manual.fat]
    const values = rawValues.map(Number)
    if (!manual.name.trim() || rawValues.some((value) => !value.trim()) || values.some((value) => !Number.isFinite(value) || value < 0)) {
      notify('Enter a name and valid non-negative nutrition values')
      return
    }
    const product: FoodProduct = {
      id: crypto.randomUUID(),
      name: manual.name.trim(),
      brand: manual.brand.trim() || undefined,
      calories: values[0],
      protein: values[1],
      carbs: values[2],
      fat: values[3],
      source: 'manual',
    }
    onChange((current) => ({ ...current, products: [product, ...current.products] }))
    setSelected(product)
    setManual({ name: '', brand: '', calories: '', protein: '', carbs: '', fat: '' })
  }

  const addMeal = (mealRecipe: Meal) => {
    const recipe = calculateRecipe(mealRecipe.ingredients)
    if (!recipe.complete) {
      notify('Enter the ingredient nutrition values before adding this meal')
      return
    }
    mealRecipe.ingredients.forEach((ingredient) => {
      if (!isCompleteNutrition(ingredient.per100)) return
      onAdd(
        { id: ingredient.productId, name: ingredient.name, calories: ingredient.per100.calories, protein: ingredient.per100.protein, carbs: ingredient.per100.carbs, fat: ingredient.per100.fat, source: 'manual' },
        ingredient.quantity,
        meal,
      )
    })
    onChange((current) => ({ ...current, meals: current.meals.map((item) => item.id === mealRecipe.id ? { ...item, lastUsed: date, uses: (item.uses ?? 0) + 1 } : item) }))
    notify(`${mealRecipe.name} added (${formatNumber(recipe.totalWeight, 0)}g)`)
  }

  const updateRecipeNutrition = (recipeId: string, ingredientIndex: number, field: keyof Nutrition, value: string) => {
    const amount = value.trim() ? Number(value) : undefined
    if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) return
    onChange((current) => ({
      ...current,
      meals: current.meals.map((recipe) => recipe.id !== recipeId ? recipe : {
        ...recipe,
        ingredients: recipe.ingredients.map((ingredient, index) => {
          if (index !== ingredientIndex) return ingredient
          const per100 = { ...ingredient.per100 }
          if (amount === undefined) delete per100[field]
          else per100[field] = amount
          return { ...ingredient, per100: Object.keys(per100).length ? per100 : undefined }
        }),
      }),
    }))
  }

  const addRecipeIngredient = () => {
    const product = data.products.find((item) => item.id === recipeProductId)
    const grams = Number(recipeGrams)
    if (!product || !Number.isFinite(grams) || grams <= 0) {
      notify('Choose a saved food and enter a positive gram amount')
      return
    }
    setRecipeIngredients((current) => [...current, {
      productId: product.id,
      name: product.name,
      quantity: grams,
      per100: { calories: product.calories, protein: product.protein, carbs: product.carbs, fat: product.fat },
    }])
  }

  const saveRecipe = () => {
    if (!recipeName.trim() || !recipeIngredients.length) {
      notify('Add a recipe name and at least one ingredient')
      return
    }
    onChange((current) => ({
      ...current,
      meals: [...current.meals, { id: crypto.randomUUID(), name: recipeName.trim(), ingredients: recipeIngredients }],
    }))
    setRecipeName('')
    setRecipeIngredients([])
    notify('Recipe saved')
  }

  return (
    <div className="screen">
      <header className="page-header"><div><p className="eyebrow">FOOD DATABASE</p><h1>Add food</h1></div></header>
      <div className="segmented">
        {(['Search', 'Barcode', 'Manual', 'Meals'] as const).map((item) => (
          <button key={item} className={mode === item ? 'active' : ''} onClick={() => setMode(item)}>{item}</button>
        ))}
      </div>

      {mode === 'Search' && (
        <>
          <div className="search-bar"><Search size={20} /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && search()} placeholder="Search foods or brands" /><button onClick={search}>Search</button></div>
          {loading && <div className="loading-state">Searching Open Food Facts...</div>}
          <div className="search-results">
            {!loading && results.length === 0 && savedProducts.map((product) => (
              <div className="product-row" key={product.id}>
                <button className="product-main" onClick={() => setSelected(product)}>
                <div><strong>{product.name}</strong><span>{product.brand || 'Custom'} · {product.source === 'off' || product.source === 'scanned' ? 'Verified database data' : 'Manual data'}</span></div>
                <div><strong>{formatNumber(product.calories, 0)}</strong><span>kcal / 100g</span></div>
                </button>
                <button className={product.favourite ? 'favourite active' : 'favourite'} aria-label={`${product.favourite ? 'Unfavourite' : 'Favourite'} ${product.name}`} onClick={() => toggleFavourite(product)}><Star size={16} fill={product.favourite ? 'currentColor' : 'none'} /></button>
              </div>
            ))}
            {results.map((product) => (
              <div className="product-row" key={product.id}>
                <button className="product-main" onClick={() => setSelected(product)}>
                <div><strong>{product.name}</strong><span>{product.brand || 'Custom'} · {product.source === 'off' || product.source === 'scanned' ? 'Verified database data' : 'Manual data'}</span></div>
                <div><strong>{formatNumber(product.calories, 0)}</strong><span>kcal / 100g</span></div>
                </button>
                <button className={product.favourite ? 'favourite active' : 'favourite'} aria-label={`${product.favourite ? 'Unfavourite' : 'Favourite'} ${product.name}`} onClick={() => toggleFavourite(product)}><Star size={16} fill={product.favourite ? 'currentColor' : 'none'} /></button>
              </div>
            ))}
          </div>
        </>
      )}

      {mode === 'Barcode' && (
        <div className="feature-panel">
          <Barcode size={38} />
          <h2>Scan a barcode</h2>
          <p>Camera access is requested only when you scan. Unavailable barcodes can be added manually.</p>
          {scanning
            ? <><div id="barcode-reader" /><button className="secondary-button" onClick={() => setScanning(false)}>Cancel scan</button></>
            : <button className="primary-button" onClick={scan}>Open camera</button>}
        </div>
      )}

      {mode === 'Manual' && (
        <div className="form-card">
          <h2>Custom food</h2>
          <label>Food name<input value={manual.name} onChange={(event) => setManual({ ...manual, name: event.target.value })} placeholder="Chicken breast" /></label>
          <label>Brand (optional)<input value={manual.brand} onChange={(event) => setManual({ ...manual, brand: event.target.value })} placeholder="Brand" /></label>
          <div className="form-grid">
            {(['calories', 'protein', 'carbs', 'fat'] as const).map((field) => (
              <label key={field}>{field === 'calories' ? 'Calories / 100g' : `${field[0].toUpperCase()}${field.slice(1)} / 100g`}<input type="number" min="0" step="0.1" value={manual[field]} onChange={(event) => setManual({ ...manual, [field]: event.target.value })} /></label>
            ))}
          </div>
          <button className="primary-button" onClick={saveManual}>Save custom food</button>
        </div>
      )}

      {mode === 'Meals' && (
        <div className="meal-recipes">
          <div className="recipe-card">
            <h2>Create a meal</h2>
            <label>Recipe name<input value={recipeName} onChange={(event) => setRecipeName(event.target.value)} placeholder="My meal" /></label>
            <div className="recipe-ingredient-form">
              <select value={recipeProductId} onChange={(event) => setRecipeProductId(event.target.value)} aria-label="Recipe ingredient">
                <option value="">Choose saved food</option>
                {savedProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </select>
              <input type="number" min="0.1" step="0.1" value={recipeGrams} onChange={(event) => setRecipeGrams(event.target.value)} aria-label="Ingredient grams" />
              <button onClick={addRecipeIngredient}>Add</button>
            </div>
            {recipeIngredients.map((ingredient, index) => <p className="recipe-ingredient" key={`${ingredient.productId}-${index}`}>{ingredient.name} · {formatNumber(ingredient.quantity, 1)}g</p>)}
            <button className="primary-button" onClick={saveRecipe}>Save recipe</button>
          </div>
          {data.meals.map((recipe) => {
            const calculated = calculateRecipe(recipe.ingredients)
            return (
              <div className="recipe-card" key={recipe.id}>
                <div className="recipe-title"><Utensils size={20} /><div><strong>{recipe.name}</strong><span>{formatNumber(calculated.totalWeight, 0)}g recipe</span></div></div>
                <div className="recipe-ingredients">
                  {recipe.ingredients.map((ingredient, index) => (
                    <div className="recipe-ingredient-row" key={`${ingredient.productId}-${index}`}>
                      <strong>{ingredient.name} · {formatNumber(ingredient.quantity, 1)}g</strong>
                      {!isCompleteNutrition(ingredient.per100) && (
                        <div className="edit-nutrition">
                          {(['calories', 'protein', 'carbs', 'fat'] as const).map((field) => (
                            <label key={field}>{field === 'calories' ? 'kcal' : `${field} g`} / 100g
                              <input type="number" min="0" step="0.1" value={ingredient.per100?.[field] ?? ''} onChange={(event) => updateRecipeNutrition(recipe.id, index, field, event.target.value)} />
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {!calculated.complete && <p className="recipe-incomplete">Enter the package nutrition values per 100g to calculate and log this recipe.</p>}
                {calculated.complete && <div className="recipe-metrics">
                  <div><strong>{formatNumber(calculated.totals.calories, 0)}</strong><span>kcal</span></div>
                  <div><strong>{formatNumber(calculated.totals.protein, 1)}g</strong><span>protein</span></div>
                  <div><strong>{formatNumber(calculated.totals.carbs, 1)}g</strong><span>carbs</span></div>
                  <div><strong>{formatNumber(calculated.totals.fat, 1)}g</strong><span>fat</span></div>
                </div>}
                {calculated.complete && <p className="recipe-per-gram">Per gram · {formatNumber(calculated.perGram.calories, 3)} kcal · {formatNumber(calculated.perGram.protein, 3)}g protein</p>}
                <button className="secondary-button" disabled={!calculated.complete} onClick={() => addMeal(recipe)}>Add meal to diary</button>
              </div>
            )
          })}
        </div>
      )}

      {selected && (
        <div className="modal-backdrop">
          <div className="add-modal">
            <button className="modal-close" onClick={() => setSelected(null)}><X size={18} /></button>
            <p className="eyebrow">{selected.source === 'off' || selected.source === 'scanned' ? 'VERIFIED DATA' : 'SAVED DATA'}</p>
            <h2>{selected.name}</h2>
            {selected.brand && <p className="muted">{selected.brand}</p>}
            <div className="macro-confirm">
              <div><strong>{formatNumber(selected.calories, 1)}</strong><span>kcal/100g</span></div>
              <div><strong>{formatNumber(selected.protein, 1)}</strong><span>protein</span></div>
              <div><strong>{formatNumber(selected.carbs, 1)}</strong><span>carbs</span></div>
              <div><strong>{formatNumber(selected.fat, 1)}</strong><span>fat</span></div>
            </div>
            <div className="edit-nutrition">
              {(['calories', 'protein', 'carbs', 'fat'] as const).map((field) => (
                <label key={field}>{field === 'calories' ? 'kcal' : `${field} g`} / 100g
                  <input type="number" min="0" step="0.1" value={selected[field]} onChange={(event) => setSelected({ ...selected, [field]: event.target.value === '' ? 0 : Number(event.target.value) })} />
                </label>
              ))}
            </div>
            <div className="form-grid">
              <label>Quantity (g)<input type="number" min="0.1" step="0.1" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
              <label>Meal<select value={meal} onChange={(event) => setMeal(event.target.value as MealType)}>{meals.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Food state<select value={state} onChange={(event) => setState(event.target.value as 'cooked' | 'uncooked')}><option value="uncooked">Uncooked</option><option value="cooked">Cooked</option></select></label>
            </div>
            <button className="primary-button" onClick={() => {
              onAdd(selected, Number(quantity), meal, state)
              setSelected(null)
            }}>Add to diary</button>
          </div>
        </div>
      )}
      {scanning && <BarcodeCamera onCode={(code) => { setScanning(false); void lookupBarcode(code) }} onError={(message) => { setScanning(false); notify(message) }} />}
    </div>
  )
}

function BarcodeCamera({ onCode, onError }: { onCode: (code: string) => void; onError: (message: string) => void }) {
  const callbacks = useRef({ onCode, onError })
  useEffect(() => {
    callbacks.current = { onCode, onError }
  }, [onCode, onError])

  useEffect(() => {
    let active = true
    let scanner: import('html5-qrcode').Html5Qrcode | undefined

    const start = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode')
        if (!active) return
        scanner = new Html5Qrcode('barcode-reader')
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 150 } },
          (code) => {
            const currentScanner = scanner
            scanner = undefined
            if (currentScanner) void currentScanner.stop().then(() => callbacks.current.onCode(code)).catch(() => callbacks.current.onError('Could not stop the camera after scanning.'))
          },
          () => {},
        )
      } catch {
        if (active) callbacks.current.onError('Camera access needs HTTPS or localhost. Allow camera access and try again.')
      }
    }

    void start()
    return () => {
      active = false
      if (scanner?.isScanning) void scanner.stop().catch(() => {})
    }
  }, [])

  return null
}

function ProgressScreen({ data }: { data: AppData }) {
  const [weekOffset, setWeekOffset] = useState(0)
  const [anchorDateKey] = useState(todayKey)
  const chartData = useMemo(() => {
    const result = []
    const firstDay = new Date(`${anchorDateKey}T12:00:00`)
    firstDay.setHours(12, 0, 0, 0)
    firstDay.setDate(firstDay.getDate() - ((firstDay.getDay() + 6) % 7) + weekOffset * 7)
    for (let offset = 0; offset < 7; offset++) {
      const date = new Date(firstDay)
      date.setDate(firstDay.getDate() + offset)
      const key = todayKey(date)
      const entries = data.entries.filter((entry) => entry.date === key)
      const totals = sumEntries(entries)
      result.push({
        date: date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }),
        calories: entries.length ? totals.calories : null,
        protein: entries.length ? totals.protein : null,
        carbs: entries.length ? totals.carbs : null,
        fat: entries.length ? totals.fat : null,
        logged: entries.length > 0,
      })
    }
    return result
  }, [anchorDateKey, data.entries, weekOffset])

  const recordedEntries = chartData.filter((item) => item.logged)
  const average = (key: 'calories' | 'protein' | 'carbs' | 'fat') =>
    recordedEntries.length ? recordedEntries.reduce((sum, item) => sum + (item[key] ?? 0), 0) / recordedEntries.length : 0
  const daysMeetingCalories = recordedEntries.filter((item) => (item.calories ?? 0) >= data.settings.calorieTarget).length
  const daysMeetingProtein = recordedEntries.filter((item) => (item.protein ?? 0) >= data.settings.proteinTarget).length
  const weights = data.weighIns.slice().sort((a, b) => a.date.localeCompare(b.date))
  const weightChart = weights.map((item) => ({ date: item.date.slice(5), kg: item.kg }))
  const latest = weights.at(-1)
  const earliest = weights.at(0)
  const weekAgo = new Date(`${anchorDateKey}T12:00:00`)
  weekAgo.setDate(weekAgo.getDate() - 7)
  const monthAgo = new Date(`${anchorDateKey}T12:00:00`)
  monthAgo.setDate(monthAgo.getDate() - 30)
  const averageWeight = (after: Date) => {
    const values = weights.filter((item) => new Date(`${item.date}T12:00:00`) >= after)
    return values.length ? values.reduce((sum, item) => sum + item.kg, 0) / values.length : undefined
  }
  const weekStart = chartData[0]?.date
  const weekEnd = chartData[6]?.date
  const weekLabel = weekOffset === 0 ? 'This week' : weekOffset === -1 ? 'Last week' : `${weekStart} – ${weekEnd}`

  return (
    <div className="screen">
      <header className="page-header"><div><p className="eyebrow">ANALYTICS</p><h1>Progress</h1></div></header>
      <div className="week-nav">
        <button aria-label="Previous week" onClick={() => setWeekOffset((offset) => offset - 1)}><ChevronLeft size={18} /></button>
        <strong>{weekLabel}</strong>
        <button aria-label="Next week" disabled={weekOffset >= 0} onClick={() => setWeekOffset((offset) => Math.min(0, offset + 1))}><ChevronRight size={18} /></button>
      </div>
      <div className="stat-grid">
        <div className="card stat-card"><span>Avg. calories</span><strong>{formatNumber(average('calories'), 0)}</strong><small>{recordedEntries.length} logged days only</small></div>
        <div className="card stat-card"><span>Avg. protein</span><strong>{formatNumber(average('protein'), 1)}g</strong><small>{daysMeetingProtein} days hit target</small></div>
        <div className="card stat-card"><span>Current weight</span><strong>{latest ? `${latest.kg} kg` : '--'}</strong><small>{earliest && latest ? `${formatNumber(latest.kg - earliest.kg, 1)} kg from first` : 'No measurements'}</small></div>
      </div>
      <div className="stat-grid macro-stats">
        <div className="card stat-card"><span>Avg. carbs</span><strong>{formatNumber(average('carbs'), 1)}g</strong></div>
        <div className="card stat-card"><span>Avg. fat</span><strong>{formatNumber(average('fat'), 1)}g</strong></div>
        <div className="card stat-card"><span>Calorie target</span><strong>{daysMeetingCalories}/{recordedEntries.length}</strong><small>days hit target</small></div>
      </div>
      <section className="card chart-card">
        <div className="section-heading"><h2>Weekly nutrition</h2><strong>averages exclude empty days</strong></div>
        <div className="chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <XAxis dataKey="date" stroke="#737980" tickLine={false} axisLine={false} />
              <YAxis stroke="#737980" tickLine={false} axisLine={false} width={42} />
              <Tooltip contentStyle={{ background: '#171a1f', border: '1px solid #30343a', borderRadius: 12 }} />
              <Line type="monotone" dataKey="calories" name="Calories" stroke="#a9ff8f" strokeWidth={3} dot={{ fill: '#a9ff8f', r: 3 }} connectNulls={false} />
              <Line type="monotone" dataKey="protein" name="Protein (g)" stroke="#77a7ff" strokeWidth={2} dot={false} connectNulls={false} yAxisId="right" />
              <YAxis yAxisId="right" orientation="right" stroke="#737980" tickLine={false} axisLine={false} width={34} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="card chart-card">
        <div className="section-heading"><h2>Bodyweight</h2><strong>{weights.length} entries</strong></div>
        <div className="weight-averages">
          <span>7-day avg <strong>{averageWeight(weekAgo) ? `${formatNumber(averageWeight(weekAgo)!, 1)} kg` : '—'}</strong></span>
          <span>30-day avg <strong>{averageWeight(monthAgo) ? `${formatNumber(averageWeight(monthAgo)!, 1)} kg` : '—'}</strong></span>
          <span>Range <strong>{weights.length ? `${Math.min(...weights.map((item) => item.kg))}–${Math.max(...weights.map((item) => item.kg))}` : '—'} kg</strong></span>
        </div>
        {weights.length ? (
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weightChart}>
                <XAxis dataKey="date" stroke="#737980" tickLine={false} axisLine={false} />
                <YAxis domain={['dataMin - 1', 'dataMax + 1']} stroke="#737980" tickLine={false} axisLine={false} width={42} />
                <Tooltip contentStyle={{ background: '#171a1f', border: '1px solid #30343a', borderRadius: 12 }} />
                <Line type="monotone" dataKey="kg" stroke="#77a7ff" strokeWidth={3} dot={{ fill: '#77a7ff', r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <div className="empty-state">No weigh-ins recorded</div>}
      </section>
    </div>
  )
}

interface HistoryProps {
  data: AppData
  selectedDate: string
  setSelectedDate: (date: string) => void
  setTab: (tab: string) => void
  setAndSave: (updater: (current: AppData) => AppData) => void
  notify: (message: string) => void
}

function HistoryScreen({ data, selectedDate, setSelectedDate, setTab, setAndSave, notify }: HistoryProps) {
  const [copySourceDate, setCopySourceDate] = useState(() => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    return todayKey(yesterday)
  })
  const [weightDate, setWeightDate] = useState(todayKey())
  const [weightValue, setWeightValue] = useState('')

  const copyYesterday = () => {
    const source = data.entries.filter((entry) => entry.date === copySourceDate)
    if (!source.length) {
      notify('No entries found for that date')
      return
    }
    const targetEntries = data.entries.filter((entry) => entry.date === selectedDate)
    const uniqueSource = source.filter((entry) => !targetEntries.some((target) =>
      target.meal === entry.meal && target.productId === entry.productId &&
      target.quantity === entry.quantity && target.name === entry.name,
    ))
    if (!uniqueSource.length) {
      notify('These foods are already in the selected day')
      return
    }
    if (!window.confirm(`Copy ${uniqueSource.length} entries from ${copySourceDate} to ${selectedDate}?`)) return
    setAndSave((current) => ({
      ...current,
      entries: [
        ...current.entries,
        ...uniqueSource.map((entry) => ({ ...entry, id: crypto.randomUUID(), date: selectedDate })),
      ],
    }))
    notify(`${uniqueSource.length} entries copied`)
  }

  const saveWeighIn = () => {
    const kg = Number(weightValue)
    if (!Number.isFinite(kg) || kg <= 0) {
      notify('Enter a valid weight in kg')
      return
    }
    const exists = data.weighIns.some((item) => item.date === weightDate)
    if (exists && !window.confirm(`Update the existing weigh-in for ${weightDate}?`)) return
    setAndSave((current) => ({
      ...current,
      weighIns: [...current.weighIns.filter((item) => item.date !== weightDate), { date: weightDate, kg }],
    }))
    setWeightValue('')
    notify('Weigh-in saved')
  }

  const uniqueDates = Array.from(new Set(data.entries.map((entry) => entry.date))).sort().reverse()
  return (
    <div className="screen">
      <header className="page-header"><div><p className="eyebrow">DIARY</p><h1>History</h1></div></header>
      <div className="copy-card">
        <CalendarDays size={22} />
        <div><strong>Copy a previous day</strong><span>Selected date is {selectedDate}</span></div>
        <input aria-label="Source date to copy" type="date" value={copySourceDate} max={selectedDate} onChange={(event) => setCopySourceDate(event.target.value)} />
        <button className="copy-action" onClick={copyYesterday}>Copy</button>
      </div>
      <section className="settings-section weight-history">
        <h2>Bodyweight · kg</h2>
        <div className="weight-edit">
          <input aria-label="Weigh-in date" type="date" value={weightDate} onChange={(event) => setWeightDate(event.target.value)} />
          <input aria-label="Weight in kilograms" type="number" min="0.1" step="0.1" placeholder="Weight" value={weightValue} onChange={(event) => setWeightValue(event.target.value)} />
          <button onClick={saveWeighIn}>Save</button>
        </div>
        {data.weighIns.slice().sort((a, b) => b.date.localeCompare(a.date)).map((item) => (
          <button className="history-row" key={item.date} onClick={() => { setWeightDate(item.date); setWeightValue(String(item.kg)) }}>
            <div><strong>{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' })}</strong><span>Tap to edit</span></div>
            <div><strong>{item.kg} kg</strong></div>
          </button>
        ))}
      </section>
      <div className="history-list">
        {uniqueDates.length ? uniqueDates.map((date) => {
          const entries = data.entries.filter((entry) => entry.date === date)
          const totals = sumEntries(entries)
          return (
            <button className="history-row" key={date} onClick={() => { setSelectedDate(date); setTab('Home') }}>
              <div><strong>{new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' })}</strong><span>{entries.length} food entries</span></div>
              <div><strong>{formatNumber(totals.calories, 0)}</strong><span>kcal</span></div>
            </button>
          )
        }) : <div className="empty-state">No diary history yet</div>}
      </div>
    </div>
  )
}

function TrainingScreen() {
  return (
    <div className="screen">
      <header className="page-header"><div><p className="eyebrow">HEVY</p><h1>Training</h1></div></header>
      <div className="feature-panel">
        <Dumbbell size={38} />
        <h2>Read-only training sync</h2>
        <p>Connect a secure server proxy in Settings to retrieve Hevy workouts. No workout or routine changes are made.</p>
        <button className="secondary-button" disabled>Hevy not configured</button>
      </div>
    </div>
  )
}

function SettingsScreen({
  data,
  setAndSave,
  notify,
}: {
  data: AppData
  setAndSave: (updater: (current: AppData) => AppData) => void
  notify: (message: string) => void
}) {
  const updateSetting = (patch: Partial<AppData['settings']>) =>
    setAndSave((current) => ({ ...current, settings: { ...current.settings, ...patch } }))

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `forge-nutrition-backup-${todayKey()}.json`
    link.click()
    URL.revokeObjectURL(url)
    notify('Backup downloaded')
  }

  const exportCsv = () => {
    const rows = [['date', 'meal', 'food', 'quantity_g', 'calories', 'protein_g', 'carbs_g', 'fat_g']]
    data.entries.forEach((entry) => {
      const nutrition = calculateEntry(entry.per100, entry.quantity)
      rows.push([entry.date, entry.meal, entry.name, String(entry.quantity), String(nutrition.calories), String(nutrition.protein), String(nutrition.carbs), String(nutrition.fat)])
    })
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `nutrition-history-${todayKey()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify('CSV exported')
  }

  const importBackup = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result)) as AppData
        if (!validateAppData(imported)) throw new Error('Invalid backup')
        if (!window.confirm('Restore this backup? Existing application data will be replaced after validation.')) return
        setAndSave(() => imported)
        notify('Backup restored')
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Could not restore backup')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className="screen">
      <header className="page-header"><div><p className="eyebrow">PREFERENCES</p><h1>Settings</h1></div></header>
      <section className="settings-section">
        <h2>Nutrition targets</h2>
        <div className="settings-card">
          <label><span>Daily calories</span><div className="number-setting"><input type="number" min="1" value={data.settings.calorieTarget} onChange={(event) => updateSetting({ calorieTarget: Math.max(1, Number(event.target.value)) })} /><b>kcal</b></div></label>
          <label><span>Daily protein</span><div className="number-setting"><input type="number" min="1" value={data.settings.proteinTarget} onChange={(event) => updateSetting({ proteinTarget: Math.max(1, Number(event.target.value)) })} /><b>g</b></div></label>
        </div>
      </section>
      <section className="settings-section">
        <h2>Weigh-in</h2>
        <div className="settings-card">
          <div className="settings-note">The in-app weigh-in prompt appears when you open the tracker. Web browsers do not reliably run scheduled reminders while closed.</div>
        </div>
      </section>
      <section className="settings-section">
        <h2>Connections</h2>
        <div className="settings-card">
          <label className="toggle-row"><span>Open Food Facts</span><input type="checkbox" checked={data.settings.offEnabled} onChange={(event) => updateSetting({ offEnabled: event.target.checked })} /></label>
        </div>
        <p className="integration-note">Apple Health requires native iOS HealthKit and is not available in this web app. Hevy credentials must stay on a separately hosted, read-only proxy; no API key is stored here.</p>
      </section>
      <section className="settings-section">
        <h2>Data</h2>
        <div className="data-actions">
          <button onClick={exportBackup}><Download size={18} /><span><strong>Export backup</strong><small>All app data</small></span></button>
          <button onClick={exportCsv}><Download size={18} /><span><strong>Export CSV</strong><small>Nutrition history</small></span></button>
          <label className="import-button"><Upload size={18} /><span><strong>Restore backup</strong><small>Replace after confirmation</small></span><input type="file" accept=".json,application/json" onChange={(event) => event.target.files?.[0] && importBackup(event.target.files[0])} /></label>
        </div>
      </section>
      <section className="settings-section">
        <h2>App information</h2>
        <div className="settings-card app-info"><span>Forge Nutrition</span><strong>Version 1.0.0</strong></div>
      </section>
    </div>
  )
}

export default App
