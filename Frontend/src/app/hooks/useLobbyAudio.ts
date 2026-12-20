import { useEffect, useMemo, useRef } from 'react'
import { useAppDispatch, useAppSelector } from './useActions'
import announceSounds from '../lib/announceSounds'
import {
  COUNTDOWN_SECONDS,
  ROUND_AUDIO_DELAY_MS,
  SECOND_MS,
} from '../lib/constants'
import { isAbortError, waitAndPlaySound } from '../lib/utils'
import { socket } from '../socket'
import { setRoundStarted, setTimeLeft } from '../store/slices/roundSlice'

export function useLobbyAudio() {
  const round = useAppSelector((state) => state.round.value)
  const stage = useAppSelector((state) => state.stage.value)
  const volume = useAppSelector((state) => state.volume.value)
  const roundDuration = useAppSelector((state) => state.roomConfig.value.roundDuration)
  const dispatch = useAppDispatch()
  const roundIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const remainingTimeRef = useRef(roundDuration)
  const roundAudioRef = useRef<HTMLAudioElement | null>(null)

  const introAudio = useMemo(
    () => new Audio(announceSounds['introSpeech.mp3']),
    []
  )
  const timesUpAudio = useMemo(() => new Audio(announceSounds['timesUp.mp3']), [])
  const countdownAudio = useMemo(
    () => new Audio(announceSounds['countdown.mp3']),
    []
  )

  useEffect(() => {
    if (roundAudioRef.current !== null) {
      roundAudioRef.current.volume = volume
    }
    introAudio.volume = volume
    timesUpAudio.volume = volume
    countdownAudio.volume = volume
  }, [volume])

  useEffect(() => {
    const playRound = async () => {
      if (round.started) {
        remainingTimeRef.current = roundDuration
        dispatch(setTimeLeft(roundDuration))
        roundIntervalRef.current = setInterval(() => {
          if (remainingTimeRef.current < 1) {
            dispatch(setRoundStarted(false))
          } else {
            remainingTimeRef.current -= 1
            dispatch(setTimeLeft(remainingTimeRef.current))
            if (remainingTimeRef.current <= COUNTDOWN_SECONDS) {
              countdownAudio.play()
            }
          }
        }, SECOND_MS)
      }
      if (roundIntervalRef.current !== null && !round.started && stage === 'game') {
        clearInterval(roundIntervalRef.current)
        if (roundAudioRef.current !== null) {
          roundAudioRef.current.pause()
          roundAudioRef.current = null
        }
        timesUpAudio.volume = volume
        socket.emit('roundAnswer', round.chosenUnit)
        waitAndPlaySound(timesUpAudio).catch(console.error)
        remainingTimeRef.current = roundDuration
        dispatch(setTimeLeft(roundDuration))
      }
    }

    playRound()

    return () => {
      if (roundIntervalRef.current !== null) clearInterval(roundIntervalRef.current)
    }
  }, [round.started])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const playSoundStart = async () => {
      if (stage === 'game') {
        try {
          introAudio.volume = volume
          await waitAndPlaySound(introAudio, ROUND_AUDIO_DELAY_MS, signal)
          socket.emit('getSoundForRound')
        } catch (error) {
          if (!isAbortError(error)) {
            console.error(error)
          }
        }
      }
    }

    playSoundStart()

    return () => {
      controller.abort()
    }
  }, [stage])

  function repeatSoundForRound() {
    if (!round.soundUrl) return
    if (roundAudioRef.current === null) {
      roundAudioRef.current = new Audio(round.soundUrl)
    }
    roundAudioRef.current.volume = volume
    roundAudioRef.current.pause()
    roundAudioRef.current.currentTime = 0
    roundAudioRef.current.play()
  }

  return repeatSoundForRound
}
