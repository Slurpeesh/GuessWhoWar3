import { MIN_ROUND_DURATION_SECONDS, MAX_ROUND_DURATION_SECONDS } from './constants'

export function isValidRoundDuration(seconds: number): boolean {
  return Number.isInteger(seconds)
    && seconds >= MIN_ROUND_DURATION_SECONDS
    && seconds <= MAX_ROUND_DURATION_SECONDS
}
