import { useAppDispatch, useAppSelector } from '@/app/hooks/useActions'
import { cn } from '@/app/lib/utils'
import { setVolume } from '@/app/store/slices/volumeSlice'
import { Slider } from '@/shared/Slider/Slider'
import { Volume, Volume1, Volume2, VolumeX } from 'lucide-react'
import { useRef } from 'react'

interface ISoundVolumeSlider {
  className?: string
}

function getVolumeIcon(volume: number) {
  if (volume === 0) return VolumeX
  if (volume <= 0.33) return Volume
  if (volume <= 0.66) return Volume1
  return Volume2
}

export default function SoundVolumeSlider({ className }: ISoundVolumeSlider) {
  const volume = useAppSelector((state) => state.volume.value)
  const restoreVolumeRef = useRef(volume)
  const dispatch = useAppDispatch()

  function handleVolumeChange(value: Array<number>) {
    const nextVolume = value[0]
    if (nextVolume !== undefined) dispatch(setVolume(nextVolume))
  }

  const isMuted = volume === 0
  const VolumeIcon = getVolumeIcon(volume)

  function toggleMute() {
    if (isMuted) {
      dispatch(setVolume(restoreVolumeRef.current))
    } else {
      restoreVolumeRef.current = volume
      dispatch(setVolume(0))
    }
  }

  return (
    <div className={cn('flex gap-2', className)}>
      {(isMuted || volume > 0) && (
        <button
          className="rounded-full hover:bg-muted/70 focus-visible:bg-muted/70 transition-colors p-1"
          onClick={toggleMute}
        >
          <VolumeIcon className={isMuted ? 'stroke-danger-hover' : 'stroke-accent'} />
        </button>
      )}
      <Slider
        defaultValue={[volume]}
        value={[volume]}
        max={1}
        step={0.02}
        onValueChange={handleVolumeChange}
      />
    </div>
  )
}
