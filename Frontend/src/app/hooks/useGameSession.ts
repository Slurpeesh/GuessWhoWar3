import type { IGuesses, IPlayer, IRoomConfig, IStage } from '@/global'
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from './useActions'
import announceSounds from '../lib/announceSounds'
import {
  ANSWER_REVEAL_MS,
  CHAT_SCROLL_THRESHOLD_PX,
  ERROR_DISPLAY_MS,
  FIRST_ROUND,
  RESULTS_AUDIO_DELAY_MS,
  ROUND_AUDIO_DELAY_MS,
  SYSTEM_SENDER_ID,
} from '../lib/constants'
import { isAbortError, waitAndPlaySound } from '../lib/utils'
import { socket } from '../socket'
import { hideError, showError } from '../store/slices/errorSlice'
import { setConnected } from '../store/slices/isConnectedSlice'
import { setNullifyPoints, setPlayers } from '../store/slices/lobbyPlayers'
import { addMessage, deleteMessages } from '../store/slices/messagesSlice'
import {
  setRoundDuration,
  setRoomId,
  setRoomMaxPlayers,
  setRoomRounds,
} from '../store/slices/roomConfigSlice'
import {
  setTimeLeft,
  setRightAnswer,
  setRound,
  setRoundInit,
  setRoundSound,
  setRoundStarted,
} from '../store/slices/roundSlice'
import { setStage } from '../store/slices/stageSlice'
import { setUserId } from '../store/slices/userSlice'

const endAudio = new Audio(announceSounds['end.mp3'])
const disappointedEndAudio = new Audio(announceSounds['dissapointEnd.mp3'])

export function useGameSession() {
  const volume = useAppSelector((state) => state.volume.value)
  const initialRound = useAppSelector((state) => state.round.value.currentRound)
  const chatMobileModal = useAppSelector((state) => state.chatMobileModal.value)
  const roundDuration = useAppSelector((state) => state.roomConfig.value.roundDuration)
  const roundDurationRef = useRef(roundDuration)
  const currentRound = useRef(initialRound)
  const audioForRoundRef = useRef<HTMLAudioElement | null>(null)
  const endAudioRef = useRef(endAudio)
  const disappointedEndAudioRef = useRef(disappointedEndAudio)
  const volumeRef = useRef(volume)
  const scrollAreaRef = useRef<HTMLDivElement | null>(null)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()

  useEffect(() => {
    roundDurationRef.current = roundDuration
  }, [roundDuration])

  useEffect(() => {
    volumeRef.current = volume
    endAudioRef.current.volume = volume
    disappointedEndAudioRef.current.volume = volume
    if (audioForRoundRef.current !== null) {
      audioForRoundRef.current.volume = volume
    }
  }, [volume])

  useEffect(() => {
    let generation = 0
    let soundUrl: string | null = null
    function cancelSessionWork() {
      generation += 1
      soundForRoundController?.abort()
      endSoundController?.abort()
      audioForRoundRef.current?.pause()
      if (soundUrl !== null) URL.revokeObjectURL(soundUrl)
      soundUrl = null
    }
    let soundForRoundController: AbortController | null = null
    let endSoundController: AbortController | null = null
    function onConnect() {
      dispatch(setConnected(true))
      if (socket.id) dispatch(setUserId(socket.id))
    }

    function onDisconnect() {
      dispatch(setConnected(false))
      onPlayerData([])
    }

    function scrollChatToBottom(force = false) {
      const area = scrollAreaRef.current
      if (!area) return

      const distanceFromBottom = Math.abs(
        area.scrollHeight - area.scrollTop - area.clientHeight
      )
      if (distanceFromBottom < CHAT_SCROLL_THRESHOLD_PX || force) {
        setTimeout(() => {
          const currentArea = scrollAreaRef.current
          if (currentArea) currentArea.scrollTop = currentArea.scrollHeight
        })
      }
    }

    function onMessage(value: string, senderId: string, senderName: string) {
      dispatch(addMessage({ value, senderId, senderName, isSeen: chatMobileModal }))
      scrollChatToBottom(senderId === socket.id)
    }

    function onPlayerData(players: Array<IPlayer>) {
      dispatch(setPlayers(players))
      if (players.length === 0) {
        cancelSessionWork()
        dispatch(setStage('init'))
        dispatch(setRoundInit())
        dispatch(deleteMessages())
        currentRound.current = FIRST_ROUND
        navigate('/')
      }
    }

    function onStageConfirm(stage: IStage) {
      dispatch(setStage(stage))
      if (stage === 'lobby') {
        navigate('/lobby')
      } else {
        navigate('/')
      }
    }

    function showTemporaryError(text: string) {
      dispatch(showError(text))
      setTimeout(() => dispatch(hideError()), ERROR_DISPLAY_MS)
    }

    const onRoomExists = () => showTemporaryError('Room already exists')
    const onNoSuchRoom = () => showTemporaryError('No such room')
    const onGameAlreadyStarted = () => showTemporaryError('Game already started')
    const onRoomIsFull = () => showTemporaryError('Room is full')
    const onInvalidRoomConfig = () => showTemporaryError('Invalid round time')

    function onRoomConfig({ id, maxPlayers, rounds, roundDuration }: IRoomConfig) {
      dispatch(setRoomId(id))
      dispatch(setRoomRounds(rounds))
      dispatch(setRoomMaxPlayers(maxPlayers))
      dispatch(setRoundDuration(roundDuration))
      dispatch(setTimeLeft(roundDuration))
      roundDurationRef.current = roundDuration
    }

    function onGameStarted() {
      dispatch(setTimeLeft(roundDurationRef.current))
      dispatch(setStage('game'))
    }

    async function onSoundForRound(sound: ArrayBuffer) {
      cancelSessionWork()
      const activeGeneration = generation
      soundForRoundController = new AbortController()
      const signal = soundForRoundController.signal
      const audioBlob = new Blob([sound], { type: 'audio/aac' })
      const audioUrl = URL.createObjectURL(audioBlob)
      soundUrl = audioUrl
      const audio = new Audio(audioUrl)
      audioForRoundRef.current = audio
      audio.volume = volumeRef.current
      try {
        await waitAndPlaySound(audio, ROUND_AUDIO_DELAY_MS, signal)
        if (generation !== activeGeneration) return
        dispatch(setRoundSound(audioUrl))
        dispatch(setRoundStarted(true))
      } catch (error) {
        if (!isAbortError(error)) {
          console.error(error)
        }
      }
    }

    function revealAnswerFor(timeout: number): Promise<void> {
      return new Promise<void>((resolve) => {
        setTimeout(resolve, timeout)
      })
    }

    async function onRoundEnd(
      rightAnswer: string,
      isGameEnded: boolean,
      _guesses: Array<IGuesses>,
      clients: Array<IPlayer>
    ) {
      const activeGeneration = generation
      const hasScoredPoints = clients.some((client) => client.points > 0)
      dispatch(setRightAnswer(rightAnswer))
      dispatch(setPlayers(clients))
      await revealAnswerFor(ANSWER_REVEAL_MS)
      if (generation !== activeGeneration) return
      dispatch(setRightAnswer(''))
      if (isGameEnded) {
        dispatch(setStage('results'))
        dispatch(setRound(FIRST_ROUND))
        endSoundController = new AbortController()
        const signal = endSoundController.signal
        try {
          const audio = hasScoredPoints ? endAudioRef.current : disappointedEndAudioRef.current
          audio.volume = volumeRef.current
          await waitAndPlaySound(audio, RESULTS_AUDIO_DELAY_MS, signal)
        } catch (error) {
          if (!isAbortError(error)) {
            console.error(error)
          }
        }
      } else {
        currentRound.current += 1
        dispatch(setRound(currentRound.current))
        socket.emit('getSoundForRound')
      }
    }

    function onTransferToLobby() {
      cancelSessionWork()
      dispatch(setNullifyPoints())
      dispatch(setRoundInit(roundDurationRef.current))
      currentRound.current = FIRST_ROUND
      dispatch(setStage('lobby'))
    }

    function announcePlayerEvent(name: string, value: 'joined' | 'left' | 'disconnected') {
      dispatch(addMessage({
        senderId: SYSTEM_SENDER_ID,
        senderName: name,
        value,
        isSeen: chatMobileModal,
      }))
      scrollChatToBottom()
    }

    const onPlayerJoined = (name: string) => announcePlayerEvent(name, 'joined')
    const onPlayerLeft = (name: string, reason: 'left' | 'disconnected') => announcePlayerEvent(name, reason)

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('message', onMessage)
    socket.on('playerData', onPlayerData)
    socket.on('stageConfirm', onStageConfirm)
    socket.on('roomExists', onRoomExists)
    socket.on('noSuchRoom', onNoSuchRoom)
    socket.on('gameAlreadyStarted', onGameAlreadyStarted)
    socket.on('roomIsFull', onRoomIsFull)
    socket.on('invalidRoomConfig', onInvalidRoomConfig)
    socket.on('roomConfig', onRoomConfig)
    socket.on('gameStarted', onGameStarted)
    socket.on('soundForRound', onSoundForRound)
    socket.on('roundEnd', onRoundEnd)
    socket.on('transferToLobby', onTransferToLobby)
    socket.on('playerJoined', onPlayerJoined)
    socket.on('playerLeft', onPlayerLeft)

    socket.connect()

    return () => {
      cancelSessionWork()
      socket.disconnect()
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('message', onMessage)
      socket.off('playerData', onPlayerData)
      socket.off('stageConfirm', onStageConfirm)
      socket.off('roomExists', onRoomExists)
      socket.off('noSuchRoom', onNoSuchRoom)
      socket.off('gameAlreadyStarted', onGameAlreadyStarted)
      socket.off('roomIsFull', onRoomIsFull)
      socket.off('invalidRoomConfig', onInvalidRoomConfig)
      socket.off('roomConfig', onRoomConfig)
      socket.off('gameStarted', onGameStarted)
      socket.off('soundForRound', onSoundForRound)
      socket.off('roundEnd', onRoundEnd)
      socket.off('transferToLobby', onTransferToLobby)
      socket.off('playerJoined', onPlayerJoined)
      socket.off('playerLeft', onPlayerLeft)
    }
  }, [])

  return scrollAreaRef
}
