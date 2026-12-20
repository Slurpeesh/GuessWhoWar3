import { afterEach, describe, expect, it, vi } from 'vitest'
const { io } = vi.hoisted(() => ({ io: vi.fn(() => ({ disconnect: vi.fn() })) }))
vi.mock('socket.io-client', () => ({ io }))
afterEach(() => vi.unstubAllEnvs())

describe('socket URL selection', () => {
  it.each([
    { primary: 'https://primary.test', legacy: 'https://legacy.test', mode: 'development', expected: 'https://primary.test' },
    { primary: '', legacy: 'https://legacy.test', mode: 'production', expected: 'https://legacy.test' },
    { primary: '', legacy: '', mode: 'production', expected: undefined },
    { primary: '', legacy: '', mode: 'development', expected: 'local' },
  ])('selects $expected in $mode', async ({ primary, legacy, mode, expected }) => {
    vi.resetModules()
    vi.stubEnv('VITE_BACKEND_URL', primary)
    vi.stubEnv('BACKEND_URL', legacy)
    vi.stubEnv('MODE', mode)
    await import('@/app/socket')
    const local = new URL(window.location.origin); local.port = '6122'
    expect(io).toHaveBeenCalledExactlyOnceWith(expected === 'local' ? local.origin : expected, { autoConnect: false })
  })
})
