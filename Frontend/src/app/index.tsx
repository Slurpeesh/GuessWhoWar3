import '@/index.css'

import LazyEntryPage from '@/pages/EntryPage/EntryPage.lazy'
import ErrorPage from '@/pages/ErrorPage/ErrorPage'
import LazyHostPage from '@/pages/HostPage/HostPage.lazy'
import LazyJoinPage from '@/pages/JoinPage/JoinPage.lazy'
import LazyLobby from '@/pages/Lobby/Lobby.lazy'
import PageLoadingScreen from '@/pages/PageLoadingScreen/PageLoadingScreen'
import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import workerUrl from './workers/sw_images.ts?worker&url'
import LazyApp from './App.lazy'
import { store } from './store'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(workerUrl)
      .catch((error) => {
        console.log('ServiceWorker registration failed: ', error)
      })
  })
}

const root = document.getElementById('root')

if (!root) {
  throw new Error('root not found')
}

const container = createRoot(root)

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <Suspense fallback={<PageLoadingScreen />}>
        <LazyApp />
      </Suspense>
    ),
    children: [
      {
        path: '/',
        element: <LazyEntryPage />,
        children: [
          {
            path: '/host',
            element: <LazyHostPage />,
          },
          {
            path: '/join',
            element: <LazyJoinPage />,
          },
        ],
      },
      {
        path: '/lobby',
        element: <LazyLobby />,
      },
    ],
    errorElement: <ErrorPage />,
  },
])

container.render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>
)
