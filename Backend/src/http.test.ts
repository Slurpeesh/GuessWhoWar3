import { describe, expect, it, vi } from 'vitest'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleRequest } from './http'

describe('HTTP handler', () => {
  it.each([
    ['/healthz', 200, 'OK'],
    ['/', 404, 'Not Found'],
    ['/missing', 404, 'Not Found'],
    [undefined, 404, 'Not Found'],
  ])('responds to %s with %s', (url, status, body) => {
    const response = { writeHead: vi.fn(), end: vi.fn() }
    handleRequest({ url } as IncomingMessage, response as unknown as ServerResponse)
    expect(response.writeHead).toHaveBeenCalledWith(status, { 'Content-Type': 'text/plain' })
    expect(response.end).toHaveBeenCalledExactlyOnceWith(body)
  })
})
