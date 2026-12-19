import { imagesUnits } from '../lib/units'

const CACHE = 'guesswho-images-v2'

declare const self: ServiceWorkerGlobalScope
const ctx = self

ctx.addEventListener('install', (e: ExtendableEvent) => {
  ctx.skipWaiting()
  e.waitUntil(
    caches.open(CACHE).then((cache) => {
      return cache.addAll(Object.values(imagesUnits))
    })
  )
})

ctx.addEventListener('activate', (e: ExtendableEvent) => {
  e.waitUntil(ctx.clients.claim())
  e.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName.startsWith('guesswho-images-') && cacheName !== CACHE) {
            console.log('Deleting old cache:', cacheName)
            return caches.delete(cacheName)
          }
          return false
        })
      )
    })
  )
})

ctx.addEventListener('fetch', (e: FetchEvent) => {
  if (e.request.destination === 'image') {
    e.respondWith(
      caches
        .match(e.request)
        .then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse
          }
          return fetch(e.request).then((networkResponse) => {
            return caches.open(CACHE).then((cache) => {
              cache.put(e.request, networkResponse.clone())
              return networkResponse
            })
          })
        })
        .catch(() => {
          return new Response('Image not available and network is offline.')
        })
    )
  } else {
    return
  }
})
