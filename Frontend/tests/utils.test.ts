import { afterEach, describe, expect, it, vi } from 'vitest'
import { cn, isAbortError, waitAndPlaySound } from '@/app/lib/utils'
import { testDigits } from '@/app/lib/regex'
import { byFilename } from '@/app/lib/assets'

describe('utility functions', () => {
  it('combines conditional classes and resolves Tailwind conflicts', () => {
    expect(cn('p-2', undefined, false, ['text-sm'], { hidden: false, block: true }, 'p-4')).toBe('text-sm block p-4')
    expect(cn('size-12', 'size-16')).toBe('size-16')
  })
  it.each(['', '0', '42', '0001', '1234567890'])('accepts digits: %j', (value) => expect(testDigits(value)).toBe(true))
  it.each(['-1', '1.2', '1e3', ' 2', '2 ', 'abc', '1a', '\n'])('rejects non-digits: %j', (value) => expect(testDigits(value)).toBe(false))
  it('indexes asset URLs by filename', () => {
    expect(byFilename({ '/assets/a.png': '/a-hash.png', '/nested/b.png': '/b-hash.png' })).toEqual({ 'a.png': '/a-hash.png', 'b.png': '/b-hash.png' })
    expect(byFilename({})).toEqual({})
  })
})

describe('abort detection', () => {
  it.each([
    { error: new DOMException('Aborted', 'AbortError'), expected: true },
    { error: Object.assign(new Error('Aborted'), { name: 'AbortError' }), expected: true },
    { error: new Error('Failure'), expected: false },
    { error: null, expected: false },
    { error: 'AbortError', expected: false },
  ])('recognizes cancellation: $expected', ({ error, expected }) => {
    expect(isAbortError(error)).toBe(expected)
  })
})

describe('audio playback', () => {
  afterEach(() => vi.useRealTimers())

  it('waits for the delay and resolves only after playback ends, removing listeners', async () => {
    vi.useFakeTimers()
    const audio = new Audio()
    const controller = new AbortController()
    const remove = vi.spyOn(controller.signal, 'removeEventListener')
    const finished = vi.fn()
    const result = waitAndPlaySound(audio, 100, controller.signal).then(finished)
    await vi.advanceTimersByTimeAsync(99)
    expect(audio.play).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(audio.play).toHaveBeenCalledOnce()
    expect(finished).not.toHaveBeenCalled()
    audio.dispatchEvent(new Event('ended'))
    await result
    expect(finished).toHaveBeenCalledOnce()
    expect(audio.onended).toBeNull()
    expect(audio.onerror).toBeNull()
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function))
  })

  it.each(['before', 'during', 'already'] as const)('cancels playback: %s', async (when) => {
    vi.useFakeTimers()
    const audio = new Audio()
    audio.currentTime = 3
    const controller = new AbortController()
    if (when === 'already') controller.abort()
    const result = waitAndPlaySound(audio, 100, controller.signal)
    const rejection = expect(result).rejects.toMatchObject({ name: 'AbortError' })
    if (when === 'during') await vi.advanceTimersByTimeAsync(100)
    controller.abort()
    await rejection
    await vi.runAllTimersAsync()
    expect(audio.pause).toHaveBeenCalledOnce()
    expect(audio.currentTime).toBe(0)
    if (when !== 'during') expect(audio.play).not.toHaveBeenCalled()
  })

  it('rejects playback failures and clears listeners', async () => {
    vi.useFakeTimers()
    const audio = new Audio()
    const error = new Error('Autoplay blocked')
    vi.mocked(audio.play).mockRejectedValueOnce(error)
    const result = waitAndPlaySound(audio)
    const rejection = expect(result).rejects.toBe(error)
    await vi.runAllTimersAsync()
    await rejection
    expect(audio.onended).toBeNull()
    expect(audio.onerror).toBeNull()
  })

  it('rejects media errors and clears listeners', async () => {
    vi.useFakeTimers()
    const audio = new Audio()
    const result = waitAndPlaySound(audio)
    const rejection = expect(result).rejects.toBeInstanceOf(Event)
    await vi.advanceTimersByTimeAsync(0)
    audio.dispatchEvent(new Event('error'))
    await rejection
    expect(audio.onended).toBeNull()
    expect(audio.onerror).toBeNull()
  })
})
