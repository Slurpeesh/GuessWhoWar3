import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function isAbortError(error: unknown): boolean {
  return (error instanceof Error || error instanceof DOMException) && error.name === 'AbortError'
}

export function waitAndPlaySound(
  audio: HTMLAudioElement,
  timeout: number = 0,
  signal?: AbortSignal
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      audio.onended = onEnded
      audio.onerror = onError
      audio.play().catch((error: unknown) => {
        clearListeners()
        reject(error)
      })
    }, timeout)

    const onEnded = () => {
      clearListeners()
      resolve()
    }

    const onError = (error: string | Event) => {
      clearListeners()
      reject(error)
    }

    const clearListeners = () => {
      clearTimeout(timer)
      audio.onended = null
      audio.onerror = null
      signal?.removeEventListener('abort', onAbort)
    }

    const onAbort = () => {
      clearListeners()
      audio.pause()
      audio.currentTime = 0
      reject(new DOMException('Aborted', 'AbortError'))
    }

    if (signal?.aborted) {
      onAbort()
    } else {
      signal?.addEventListener('abort', onAbort, { once: true })
    }
  })
}
