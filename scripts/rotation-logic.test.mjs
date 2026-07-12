import test from "node:test"
import assert from "node:assert/strict"
import {
  calculateMomentumRaw,
  estimateLeadMonths,
  estimateCountdownMonths,
  normalizeRotationScores,
  progressPercent,
  returnOverWeeks,
} from "../lib/rotation-logic.ts"

test("estimateLeadMonths clamps and rewards leader sectors", () => {
  assert.equal(estimateLeadMonths("leader", 100), 8)
  assert.equal(estimateLeadMonths("follower", 90), 7)
  assert.equal(estimateLeadMonths("defensive", 40), 2)
})

test("estimateCountdownMonths uses index and score gap", () => {
  assert.equal(estimateCountdownMonths(0, 100, 92), 2)
  assert.equal(estimateCountdownMonths(1, 100, 80), 4)
  assert.equal(estimateCountdownMonths(2, 95, 70), 6)
})

test("progressPercent clamps to 0 to 100", () => {
  assert.equal(progressPercent(0, 10), 0)
  assert.equal(progressPercent(5, 10), 50)
  assert.equal(progressPercent(12, 10), 100)
})

test("returnOverWeeks and momentum score react to stronger history", () => {
  const strong = Array.from({ length: 60 }, (_, i) => ({ adjustedClose: 160 - i }))
  const weak = Array.from({ length: 60 }, (_, i) => ({ adjustedClose: 106 - i * 0.1 }))
  assert.ok(returnOverWeeks(strong, 4) > returnOverWeeks(weak, 4))
  assert.ok(calculateMomentumRaw(strong) > calculateMomentumRaw(weak))
})

test("normalizeRotationScores maps raw scores into a 0-100 range", () => {
  const output = normalizeRotationScores([
    { name: "A", rawScore: 1 },
    { name: "B", rawScore: 2 },
    { name: "C", rawScore: 3 },
  ])
  assert.equal(output[0].rotationScore, 0)
  assert.equal(output[1].rotationScore, 50)
  assert.equal(output[2].rotationScore, 100)
})
