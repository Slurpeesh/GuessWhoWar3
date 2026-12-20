import { describe, expect, it } from 'vitest'
import { isValidRoundDuration } from '@/app/lib/roundDuration'

describe('round duration validation', () => {
  it.each([1, 20, 45, 300])('accepts %s seconds', (seconds) => {
    expect(isValidRoundDuration(seconds)).toBe(true)
  })
  it.each([0, -1, 301, 1.5, NaN, Infinity])('rejects %s seconds', (seconds) => {
    expect(isValidRoundDuration(seconds)).toBe(false)
  })
})
