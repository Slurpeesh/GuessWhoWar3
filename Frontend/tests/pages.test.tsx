import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
const route = vi.hoisted(() => ({ error: undefined as unknown }))
vi.mock('react-router-dom', async (original) => ({ ...await original<typeof import('react-router-dom')>(), useRouteError: () => route.error }))
vi.mock('@/app/socket', () => import('./socket'))
import { renderApp } from './render'
import { socket } from './socket'
import { setConnected } from '@/app/store/slices/isConnectedSlice'
import EntryPage from '@/pages/EntryPage/EntryPage'
import ErrorPage from '@/pages/ErrorPage/ErrorPage'
import PageLoadingScreen from '@/pages/PageLoadingScreen/PageLoadingScreen'
import Dev from '@/pages/Dev/Dev'
import { Toggle } from '@/shared/Toggle/Toggle'

describe('navigation and feedback', () => {
  it('lets users select the host and join routes', async () => {
    const user = userEvent.setup()
    renderApp(<EntryPage />)
    const host = screen.getByRole('link', { name: 'Host new lobby' })
    const join = screen.getByRole('link', { name: 'Join lobby' })
    await user.click(host)
    expect(host).toHaveAttribute('aria-current', 'page')
    expect(join).not.toHaveAttribute('aria-current')
    await user.click(join)
    expect(join).toHaveAttribute('aria-current', 'page')
    expect(host).not.toHaveAttribute('aria-current')
  })
  it.each([
    { error: new Error('Failure'), expected: 'Failure' },
    { error: 'String error', expected: 'String error' },
    { error: { status: 404, statusText: 'Not Found', internal: false, data: null }, expected: '404 Not Found' },
    { error: { unexpected: true }, expected: 'Unknown error' },
  ])('renders route errors: $expected', ({ error, expected }) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    route.error = error
    renderApp(<ErrorPage />)
    expect(screen.getByText(expected)).toBeVisible()
  })
  it('announces page loading', () => {
    renderApp(<PageLoadingScreen />)
    expect(screen.getByRole('status')).toBeVisible()
  })
  it('connects and disconnects from developer controls', () => {
    const { store } = renderApp(<Dev />)
    expect(screen.getByText('Connected: false')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }))
    expect(socket.connect).toHaveBeenCalledOnce()
    act(() => { store.dispatch(setConnected(true)) })
    expect(screen.getByText('Connected: true')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    expect(socket.disconnect).toHaveBeenCalledOnce()
  })
  it('toggles a shared control using its accessible pressed state', async () => {
    const user = userEvent.setup()
    renderApp(<Toggle>Sound</Toggle>)
    const toggle = screen.getByRole('button', { name: 'Sound' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })
})
