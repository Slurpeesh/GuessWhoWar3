import type { ReactElement } from 'react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { render } from '@testing-library/react'
import { createAppStore } from '@/app/store'

export function renderApp(ui: ReactElement, store = createAppStore()) {
  return {
    store,
    ...render(<Provider store={store}><MemoryRouter>{ui}</MemoryRouter></Provider>),
  }
}
