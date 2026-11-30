// Pure helpers (no DOM, no storage) so they can be tested with node --test.
import { LOCALE, t } from './i18n.js'

export const MEALS = [
  { id: 'breakfast', label: t('Petit-déjeuner') },
  { id: 'lunch', label: t('Déjeuner') },
  { id: 'dinner', label: t('Dîner') },
  { id: 'snack', label: t('En-cas') },
]
export const mealLabel = id => MEALS.find(m => m.id === id)?.label ?? id

// The user's local calendar day, never derived from UTC (a 23:30 snack stays on today).
export function localDay(d = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number)
  return localDay(new Date(y, m - 1, d + n))
}

export function formatDay(day, today = localDay()) {
  if (day === today) return t("Aujourd'hui")
  if (day === addDays(today, -1)) return t('Hier')
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE,{ weekday: 'long', day: 'numeric', month: 'long' })
}

// Default meal from the clock, so "+" from the diary header lands where people expect.
export function mealForHour(h) {
  if (h < 11) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 18) return 'snack'
  return 'dinner'
}

const r1 = n => Math.round(n * 10) / 10

// per100 = { kcal, carbs, protein, fat, fiber? } per 100 g; fiber stays null when unknown.
export function nutrientsFor(per100, grams) {
  const g = Number(grams)
  const f = g > 0 ? g / 100 : 0
  return {
    kcal: Math.round(per100.kcal * f), carbs: r1(per100.carbs * f), protein: r1(per100.protein * f), fat: r1(per100.fat * f),
    fiber: per100.fiber == null ? null : r1(per100.fiber * f),
  }
}

// fiber sums only the entries that know it; fiberMissing counts the others so the screen can say so.
export function totals(entries) {
  const t = { kcal: 0, carbs: 0, protein: 0, fat: 0, fiber: 0 }
  let fiberMissing = 0
  for (const e of entries) {
    for (const k in t) t[k] += Number(e[k]) || 0
    if (e.fiber == null) fiberMissing++
  }
  for (const k in t) t[k] = k === 'kcal' ? Math.round(t[k]) : r1(t[k])
  return { ...t, fiberMissing }
}

// Fibre target in g/day: 14 g per 1000 kcal of the calorie goal (IOM), never under the Anses 30 g (see #/learn/fibres).
export const fiberGoal = (kcal = 3000) => Math.max(30, Math.round(kcal * 14 / 1000))

// Mean fibre per day over the days that have at least one entry (an unlogged day is not a 0 g day).
export function fiberAverage(entries) {
  const days = new Set(entries.map(e => e.logged_on))
  return days.size ? r1(totals(entries).fiber / days.size) : null
}

// 4 kcal/g carbs & protein, 9 kcal/g fat
export function macroGoals({ kcal_per_day, carbs_pct, protein_pct, fat_pct }) {
  return {
    carbs: Math.round(kcal_per_day * carbs_pct / 100 / 4),
    protein: Math.round(kcal_per_day * protein_pct / 100 / 4),
    fat: Math.round(kcal_per_day * fat_pct / 100 / 9),
  }
}

// Grams typed by a person: accepts "12,5", rejects empty / negative / absurd.
export function parseGrams(text) {
  const n = Number(String(text).replace(',', '.').trim())
  return Number.isFinite(n) && n > 0 && n <= 5000 ? n : null
}

// Nutrients for n servings of a recipe whose *_total columns cover the whole pot.
export function recipeFor(recipe, n) {
  const f = recipe.servings > 0 ? Number(n) / recipe.servings : 0
  return {
    kcal: Math.round(recipe.kcal_total * f), carbs: r1(recipe.carbs_total * f),
    protein: r1(recipe.protein_total * f), fat: r1(recipe.fat_total * f),
    fiber: recipe.fiber_total == null ? null : r1(recipe.fiber_total * f),
  }
}

// Decimal typed by a person ("2,5"), within [min, max]; null otherwise.
export function parseNumber(text, min = 0, max = Infinity) {
  const s = String(text).replace(',', '.').trim()
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

// ---- onboarding (S01–S03)

export const ACTIVITY = [
  ['sedentary', t('Sédentaire'), t('Bureau, peu de marche'), 1.2],
  ['light', t('Peu actif'), t('Marche, sport 1–2 fois/semaine'), 1.375],
  ['moderate', t('Actif'), t('Sport 3–4 fois/semaine'), 1.55],
  ['active', t('Très actif'), t('Sport presque tous les jours'), 1.725],
  ['very_active', t('Extrêmement actif'), t('Métier physique + sport'), 1.9],
]

export function ageOn(birthDate, today = localDay()) {
  const [by, bm, bd] = birthDate.split('-').map(Number)
  const [ty, tm, td] = today.split('-').map(Number)
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0)
}

// Mifflin-St Jeor resting energy; 'other' uses the midpoint of the two sex constants.
export function bmr({ sex, weight_kg, height_cm, age }) {
  const s = sex === 'male' ? 5 : sex === 'female' ? -161 : -78
  return 10 * weight_kg + 6.25 * height_cm - 5 * age + s
}

export const bmi = (kg, cm) => kg / (cm / 100) ** 2

const KCAL_FLOOR = { male: 1500, female: 1200, other: 1350 } // common clinical minimums without supervision
const MACROS = { lose: [40, 30, 30], maintain: [50, 20, 30], gain: [45, 25, 30] }

// p: { sex, birth_date, height_cm, weight_kg, activity_level, type: lose|maintain|gain, target_weight_kg? }
// -> { kcal_per_day, carbs_pct, protein_pct, fat_pct, tdee, weeks, floored }
export function planGoal(p, today = localDay()) {
  const age = ageOn(p.birth_date, today)
  const tdee = bmr({ ...p, age }) * ACTIVITY.find(a => a[0] === p.activity_level)[3]
  const delta = p.type === 'lose' ? -500 : p.type === 'gain' ? 300 : 0 // ~0.5 kg/week down, ~0.3 kg/week up
  const floor = KCAL_FLOOR[p.sex] ?? 1350
  const raw = Math.round((tdee + delta) / 10) * 10
  const kcal = Math.min(6000, Math.max(floor, raw))
  const [carbs_pct, protein_pct, fat_pct] = MACROS[p.type]
  const diff = p.target_weight_kg ? Math.abs(p.weight_kg - p.target_weight_kg) : 0
  const perWeek = p.type === 'lose' ? 0.5 : p.type === 'gain' ? 0.3 : 0
  return {
    kcal_per_day: kcal, carbs_pct, protein_pct, fat_pct, tdee: Math.round(tdee),
    weeks: perWeek && diff ? Math.ceil(diff / perWeek) : null, floored: kcal > raw,
  }
}

// Returns an error message for the field, or null. Adults only for a calorie deficit; no target under BMI 18.5.
export function checkProfile(p, today = localDay()) {
  const e = {}
  const age = p.birth_date ? ageOn(p.birth_date, today) : null
  if (!p.sex) e.sex = t('Choisis une option.')
  if (age == null || age < 13 || age > 110) e.birth_date = t('Entre une date de naissance valide (13 ans minimum).')
  if (!(p.height_cm >= 120 && p.height_cm <= 230)) e.height_cm = t('Entre une taille entre 120 et 230 cm.')
  if (!(p.weight_kg >= 30 && p.weight_kg <= 300)) e.weight_kg = t('Entre un poids entre 30 et 300 kg.')
  if (!p.activity_level) e.activity_level = t("Choisis ton niveau d'activité.")
  if (p.type === 'lose' && age != null && age < 18) e.type = t("Avant 18 ans, l'app ne propose pas de perte de poids. Parles-en à un médecin.")
  if (p.type !== 'maintain' && !e.height_cm && !e.weight_kg) {
    const target = p.target_weight_kg
    if (!(target >= 30 && target <= 300)) e.target_weight_kg = t('Entre un poids cible entre 30 et 300 kg.')
    else if (p.type === 'lose' && target >= p.weight_kg) e.target_weight_kg = t('Pour perdre du poids, la cible doit être sous ton poids actuel.')
    else if (p.type === 'gain' && target <= p.weight_kg) e.target_weight_kg = t('Pour prendre du poids, la cible doit être au-dessus de ton poids actuel.')
    else if (p.type === 'lose' && bmi(target, p.height_cm) < 18.5) e.target_weight_kg = t('Cette cible est sous un IMC de 18,5. Le minimum conseillé pour ta taille est {kg} kg.', { kg: Math.ceil(18.5 * (p.height_cm / 100) ** 2) })
  }
  return e
}

// Editing an entry's amount: nutrients were frozen at log time, so scale them by the ratio
// (works for foods, dishes and photo estimates alike, without re-reading the source).
export function scaleEntry(e, amount) {
  const old = Number(e.grams ?? e.servings)
  const f = old > 0 ? amount / old : 0
  return { kcal: Math.round(e.kcal * f), carbs: r1(e.carbs * f), protein: r1(e.protein * f), fat: r1(e.fat * f) }
}

// ---- recipe import + shopping list (S16, S17)

// Android's share sheet fills title / text / url unevenly (Instagram puts the link in text): first http(s) link wins.
export function sharedLink(params) {
  for (const k of ['url', 'text', 'title']) {
    const m = (params.get(k) ?? '').match(/https?:\/\/\S+/)
    if (m) return m[0]
  }
  return null
}

// Shopping lines for n servings of a saved dish: "Riz blanc cuit · 200 g".
export function shoppingLines(recipe, n) {
  const f = recipe.servings > 0 ? n / recipe.servings : 1
  return recipe.recipe_ingredients.map(i => `${i.foods.name} · ${Math.round(i.grams * f)} g`)
}

// Plain text for the share sheet (Keep, WhatsApp, SMS…): unchecked items only.
export function shoppingText(items) {
  return items.filter(i => !i.checked).map(i => `- ${i.text}`).join('\n')
}

// Phones may label HEIC photos '' or application/octet-stream instead of image/heic.
export const maybeImage = f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name ?? '') || !f.type
