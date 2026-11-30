import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, localDay, macroGoals, mealForHour, nutrientsFor, parseGrams, totals } from './lib.js'

test('localDay uses local calendar, addDays crosses months and years', () => {
  assert.equal(localDay(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
  assert.equal(addDays('2026-01-01', -1), '2025-12-31')
  assert.equal(addDays('2026-02-28', 1), '2026-03-01')
})

test('nutrientsFor scales per 100 g and guards bad grams', () => {
  const rice = { kcal: 130, carbs: 28.6, protein: 2.7, fat: 0.3 }
  assert.deepEqual(nutrientsFor(rice, 180), { kcal: 234, carbs: 51.5, protein: 4.9, fat: 0.5, fiber: null })
  assert.deepEqual(nutrientsFor(rice, 0), { kcal: 0, carbs: 0, protein: 0, fat: 0, fiber: null })
  assert.deepEqual(nutrientsFor(rice, 'abc'), { kcal: 0, carbs: 0, protein: 0, fat: 0, fiber: null })
  assert.equal(nutrientsFor({ ...rice, fiber: 1.3 }, 180).fiber, 2.3)
})

test('totals sums and rounds', () => {
  assert.deepEqual(totals([{ kcal: 234, carbs: 51.5, protein: 4.9, fat: 0.5 }, { kcal: 0.4, carbs: 0.05, protein: 0, fat: 0 }]),
    { kcal: 234, carbs: 51.6, protein: 4.9, fat: 0.5, fiber: 0, fiberMissing: 2 })
  assert.deepEqual(totals([]), { kcal: 0, carbs: 0, protein: 0, fat: 0, fiber: 0, fiberMissing: 0 })
})

test('totals counts known fibre and the entries without it', () => {
  const t = totals([{ kcal: 100, fiber: 4.25 }, { kcal: 50, fiber: 0 }, { kcal: 80, fiber: null }, { kcal: 20, fiber: 2.1 }])
  assert.equal(t.fiber, 6.4)
  assert.equal(t.fiberMissing, 1)
})

import { fiberAverage, fiberGoal } from './lib.js'

test('fiberGoal is 14 g per 1000 kcal, 3000 kcal by default, 30 g floor', () => {
  assert.equal(fiberGoal(3000), 42)
  assert.equal(fiberGoal(), 42)
  assert.equal(fiberGoal(3300), 46)
  assert.equal(fiberGoal(1800), 30)
})

test('fiberAverage divides by logged days only', () => {
  assert.equal(fiberAverage([{ logged_on: '2026-11-28', fiber: 10 }, { logged_on: '2026-11-28', fiber: 5 }, { logged_on: '2026-11-30', fiber: 20 }]), 17.5)
  assert.equal(fiberAverage([]), null)
})

test('macroGoals converts % of kcal to grams', () => {
  assert.deepEqual(macroGoals({ kcal_per_day: 2000, carbs_pct: 50, protein_pct: 20, fat_pct: 30 }), { carbs: 250, protein: 100, fat: 67 })
})

test('parseGrams accepts comma decimals, rejects junk', () => {
  assert.equal(parseGrams('12,5'), 12.5)
  assert.equal(parseGrams(' 200 '), 200)
  for (const bad of ['', '0', '-3', 'abc', '99999']) assert.equal(parseGrams(bad), null)
})

test('mealForHour', () => {
  assert.deepEqual([7, 12, 16, 20].map(mealForHour), ['breakfast', 'lunch', 'snack', 'dinner'])
})

import { parseNumber, recipeFor } from './lib.js'

test('recipeFor scales the pot to n servings', () => {
  const pot = { servings: 4, kcal_total: 2000, carbs_total: 200, protein_total: 100, fat_total: 80 }
  assert.deepEqual(recipeFor(pot, 1), { kcal: 500, carbs: 50, protein: 25, fat: 20, fiber: null })
  assert.deepEqual(recipeFor({ ...pot, fiber_total: 30 }, 1.5), { kcal: 750, carbs: 75, protein: 37.5, fat: 30, fiber: 11.3 })
  assert.deepEqual(recipeFor({ ...pot, servings: 0 }, 1).kcal, 0)
})

test('parseNumber', () => {
  assert.equal(parseNumber('2,5'), 2.5)
  assert.equal(parseNumber('0'), 0)
  assert.equal(parseNumber('', 0), null)
  assert.equal(parseNumber('901', 0, 900), null)
  assert.equal(parseNumber('-1'), null)
})

import { ageOn, bmr, checkProfile, planGoal } from './lib.js'

test('ageOn counts birthdays correctly', () => {
  assert.equal(ageOn('1990-10-21', '2026-10-20'), 35)
  assert.equal(ageOn('1990-10-20', '2026-10-20'), 36)
  assert.equal(ageOn('2000-02-29', '2026-02-28'), 25)
})

test('bmr matches Mifflin-St Jeor', () => {
  assert.equal(bmr({ sex: 'male', weight_kg: 80, height_cm: 180, age: 30 }), 1780)
  assert.equal(bmr({ sex: 'female', weight_kg: 60, height_cm: 165, age: 30 }), 1320.25)
})

test('planGoal: deficit, macros, weeks, floor', () => {
  const man = { sex: 'male', birth_date: '1996-01-01', height_cm: 180, weight_kg: 80, activity_level: 'moderate', type: 'lose', target_weight_kg: 75 }
  // 1780 * 1.55 = 2759 -> -500 = 2259 -> 2260
  assert.deepEqual(planGoal(man, '2026-10-20'), { kcal_per_day: 2260, carbs_pct: 40, protein_pct: 30, fat_pct: 30, tdee: 2759, weeks: 10, floored: false })
  const small = { sex: 'female', birth_date: '1996-01-01', height_cm: 150, weight_kg: 50, activity_level: 'sedentary', type: 'lose', target_weight_kg: 47 }
  const p = planGoal(small, '2026-10-20')
  assert.equal(p.kcal_per_day, 1200)
  assert.equal(p.floored, true)
  const m = planGoal({ ...man, type: 'maintain', target_weight_kg: null }, '2026-10-20')
  assert.equal(m.kcal_per_day, 2760)
  assert.equal(m.weeks, null)
  assert.equal(m.carbs_pct + m.protein_pct + m.fat_pct, 100)
})

test('checkProfile guards minors and unhealthy targets', () => {
  const base = { sex: 'female', birth_date: '1996-01-01', height_cm: 165, weight_kg: 60, activity_level: 'light', type: 'lose', target_weight_kg: 55 }
  assert.deepEqual(checkProfile(base, '2026-10-20'), {})
  assert.match(checkProfile({ ...base, birth_date: '2010-06-01' }, '2026-10-20').type, /18 ans/)
  assert.match(checkProfile({ ...base, target_weight_kg: 48 }, '2026-10-20').target_weight_kg, /51 kg/)
  assert.match(checkProfile({ ...base, target_weight_kg: 62 }, '2026-10-20').target_weight_kg, /sous ton poids/)
  assert.ok(checkProfile({ ...base, height_cm: 90 }, '2026-10-20').height_cm)
  assert.deepEqual(checkProfile({ ...base, type: 'maintain', target_weight_kg: null }, '2026-10-20'), {})
})

import { scaleEntry } from './lib.js'

test('scaleEntry scales frozen nutrients by grams or servings', () => {
  assert.deepEqual(scaleEntry({ grams: 180, kcal: 234, carbs: 51.5, protein: 4.9, fat: 0.5 }, 90), { kcal: 117, carbs: 25.8, protein: 2.5, fat: 0.3 })
  assert.deepEqual(scaleEntry({ grams: null, servings: 1.5, kcal: 480, carbs: 60, protein: 30, fat: 12 }, 1), { kcal: 320, carbs: 40, protein: 20, fat: 8 })
})

import { sharedLink, shoppingLines, shoppingText } from './lib.js'

test('sharedLink finds the link wherever the share sheet put it', () => {
  const p = s => new URLSearchParams(s)
  assert.equal(sharedLink(p('url=https://youtu.be/dQw4w9WgXcQ')), 'https://youtu.be/dQw4w9WgXcQ')
  assert.equal(sharedLink(p(`text=${encodeURIComponent('Regarde ça https://www.instagram.com/reel/C1x/?igsh=a b')}`)), 'https://www.instagram.com/reel/C1x/?igsh=a')
  assert.equal(sharedLink(p('title=Recette&text=pas de lien')), null)
})

test('shoppingLines scales grams to the portions cooked; shoppingText skips checked', () => {
  const r = { servings: 4, recipe_ingredients: [{ grams: 400, foods: { name: 'Riz' } }, { grams: 3, foods: { name: 'Sel' } }] }
  assert.deepEqual(shoppingLines(r, 2), ['Riz · 200 g', 'Sel · 2 g'])
  assert.equal(shoppingText([{ text: 'Riz', checked: false }, { text: 'Sel', checked: true }, { text: 'Œufs', checked: false }]), '- Riz\n- Œufs')
})

import { maybeImage } from './lib.js'
test('maybeImage lets unlabeled HEIC through, refuses text', () => {
  assert.ok(maybeImage({ type: 'image/jpeg', name: 'a.jpg' }))
  assert.ok(maybeImage({ type: '', name: 'IMG_1.HEIC' }))
  assert.ok(maybeImage({ type: 'application/octet-stream', name: 'x.heif' }))
  assert.ok(!maybeImage({ type: 'text/plain', name: 'notes.txt' }))
})
