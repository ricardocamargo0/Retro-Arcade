import assert from 'node:assert/strict'
import test from 'node:test'
import { getProfileAchievements } from './profile-progress.js'

test('new player starts with every achievement locked', () => {
  const achievements = getProfileAchievements({
    totalMatches: 0,
    totalPoints: 0,
    bestScore: 0,
  })

  assert.equal(achievements.length, 4)
  assert.ok(achievements.every((achievement) => !achievement.unlocked))
})

test('first match and veteran achievements unlock at their match thresholds', () => {
  const before = getProfileAchievements({
    totalMatches: 4,
    totalPoints: 0,
    bestScore: 0,
  })
  const atThreshold = getProfileAchievements({
    totalMatches: 5,
    totalPoints: 0,
    bestScore: 0,
  })

  assert.equal(before.find((item) => item.id === 'first-match')?.unlocked, true)
  assert.equal(before.find((item) => item.id === 'arcade-veteran')?.unlocked, false)
  assert.equal(atThreshold.find((item) => item.id === 'arcade-veteran')?.unlocked, true)
})

test('century achievement unlocks at 100 accumulated points', () => {
  assert.equal(
    getProfileAchievements({ totalMatches: 0, totalPoints: 99, bestScore: 0 }).find(
      (item) => item.id === 'century',
    )?.unlocked,
    false,
  )
  assert.equal(
    getProfileAchievements({ totalMatches: 0, totalPoints: 100, bestScore: 0 }).find(
      (item) => item.id === 'century',
    )?.unlocked,
    true,
  )
})

test('high score achievement unlocks at seven points in a single match', () => {
  assert.equal(
    getProfileAchievements({ totalMatches: 0, totalPoints: 1000, bestScore: 6 }).find(
      (item) => item.id === 'high-score',
    )?.unlocked,
    false,
  )
  assert.equal(
    getProfileAchievements({ totalMatches: 0, totalPoints: 0, bestScore: 7 }).find(
      (item) => item.id === 'high-score',
    )?.unlocked,
    true,
  )
})

test('achievement checks do not mutate the supplied summary', () => {
  const summary = Object.freeze({ totalMatches: 5, totalPoints: 100, bestScore: 7 })
  assert.equal(getProfileAchievements(summary).filter((item) => item.unlocked).length, 4)
  assert.deepEqual(summary, { totalMatches: 5, totalPoints: 100, bestScore: 7 })
})
