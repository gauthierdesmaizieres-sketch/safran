import { assertEquals } from 'jsr:@std/assert@1'
import { checkItems } from './validate.ts'

Deno.test('keeps a sane item and converts to per 100 g', () => {
  const [i] = checkItems([{ label: ' Riz ', grams: 180, kcal: 234, carbs: 51.5, protein: 4.9, fat: 0.5, confidence: 0.9 }])
  assertEquals(i, { label: 'Riz', grams: 180, per100: { kcal: 130, carbs: 28.6, protein: 2.7, fat: 0.3, fiber: null }, confidence: 0.9 })
})

Deno.test('fibre is kept per 100 g, absurd fibre becomes unknown', () => {
  const item = { label: 'Lentilles', grams: 200, kcal: 232, carbs: 40, protein: 18, fat: 0.8, confidence: 0.8 }
  assertEquals(checkItems([{ ...item, fiber: 15.8 }])[0].per100.fiber, 7.9)
  assertEquals(checkItems([{ ...item, fiber: 60 }])[0].per100.fiber, null)
  assertEquals(checkItems([{ ...item, fiber: -1 }])[0].per100.fiber, null)
})

Deno.test('kcal that contradicts the macros is recomputed', () => {
  const [i] = checkItems([{ label: 'Poulet', grams: 100, kcal: 900, carbs: 0, protein: 27, fat: 9, confidence: 2 }])
  assertEquals(i.per100.kcal, 189)
  assertEquals(i.confidence, 1)
})

Deno.test('drops junk: no label, bad grams, strings, impossible density', () => {
  assertEquals(checkItems([
    { label: '', grams: 100, kcal: 1, carbs: 0, protein: 0, fat: 0, confidence: 1 },
    { label: 'x', grams: 0, kcal: 1, carbs: 0, protein: 0, fat: 0, confidence: 1 },
    { label: 'x', grams: 9000, kcal: 1, carbs: 0, protein: 0, fat: 0, confidence: 1 },
    { label: 'x', grams: 10, kcal: '5', carbs: 0, protein: 0, fat: 0, confidence: 1 },
    { label: 'x', grams: 10, kcal: 200, carbs: 0, protein: 0, fat: 22, confidence: 1 },
  ]), [])
  assertEquals(checkItems(null as never), [])
})
