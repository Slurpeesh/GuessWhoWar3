import Loader from '@/entities/Loader/Loader'
import SoundVolumeSlider from '@/features/SoundVolumeSlider/SoundVolumeSlider'
import ThemeButton from '@/features/ThemeButton/ThemeButton'
import { CircleAlert } from 'lucide-react'
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { useAppSelector } from './hooks/useActions'
import { useDeviceDetection } from './hooks/useDeviceDetection'
import { useGameSession } from './hooks/useGameSession'
import { cn } from './lib/utils'

export default function App() {
  const error = useAppSelector((state) => state.error.value)
  const device = useAppSelector((state) => state.device.value)
  const isConnected = useAppSelector((state) => state.isConnected.value)
  const scrollAreaRef = useGameSession()
  useDeviceDetection()

  return (
    <div className="w-dvw h-dvh flex flex-col md:flex-row text-foreground bg-background">
      {error.isVisible && (
        <div className="absolute z-50 top-5 right-5 flex items-center gap-2 bg-danger p-2 rounded-lg">
          <CircleAlert />
          <p className="font-semibold">{error.text}</p>
        </div>
      )}
      <Suspense
        fallback={
          <div className="absolute z-50 top-0 left-0 w-dvw h-dvh flex justify-center items-center">
            <Loader className="w-32" />
          </div>
        }
      >
        <Outlet context={scrollAreaRef} />
      </Suspense>
      {device !== 'mobile' && (
        <SoundVolumeSlider className="absolute bottom-5 right-5 w-40 md:w-60" />
      )}
      <ThemeButton
        className={cn('fixed z-40 bottom-14 right-3', {
          'bottom-3': device === 'mobile',
        })}
      />
      {!isConnected && (
        <div className="absolute z-50 top-0 left-0 w-dvw h-dvh bg-muted/80 flex flex-col gap-5 justify-center items-center">
          <Loader />
          <p className="text-xl">Connecting...</p>
        </div>
      )}
    </div>
  )
}
