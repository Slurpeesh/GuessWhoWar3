export const MIN_ROUND_DURATION_SECONDS = 1
export const MAX_ROUND_DURATION_SECONDS = 300

export function isValidRoundDuration(seconds: number): boolean {
  return Number.isInteger(seconds)
    && seconds >= MIN_ROUND_DURATION_SECONDS
    && seconds <= MAX_ROUND_DURATION_SECONDS
}
