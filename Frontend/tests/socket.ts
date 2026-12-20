import { vi } from 'vitest'

// Transport double: no network; handlers and outbound events remain observable.
export const socket = {
  id: 'self', connected: false,
  on: vi.fn(), off: vi.fn(), emit: vi.fn(),
  connect: vi.fn(), disconnect: vi.fn(),
}

export async function serverEvent(name: string, ...args: unknown[]) {
  const listener: unknown = socket.on.mock.calls.find(([event]) => event === name)?.[1]
  if (typeof listener !== 'function') throw new Error('Unregistered event: ' + name)
  await listener(...args)
}
