import { useAppDispatch, useAppSelector } from '@/app/hooks/useActions'
import { useLobbyAudio } from '@/app/hooks/useLobbyAudio'
import { UNREAD_BADGE_LIMIT } from '@/app/lib/constants'
import { bgLobby } from '@/app/lib/imgs'
import { socket } from '@/app/socket'
import { setChatMobileModal } from '@/app/store/slices/chatMobileModalSlice'
import { setChosenUnit } from '@/app/store/slices/roundSlice'
import { setRole } from '@/app/store/slices/userSlice'
import AccordionLobbyPlayers from '@/features/AccordionLobbyPlayers/AccordionLobbyPlayers'
import LobbyPlayers from '@/features/LobbyPlayers/LobbyPlayers'
import ShareCopyButton from '@/features/ShareCopyButton/ShareCopyButton'
import LobbyChat from '@/widgets/LobbyChat/LobbyChat'
import MobileModalChat from '@/widgets/MobileModalChat/MobileModalChat'
import UnitToggleGroup from '@/widgets/UnitToggleGroup/UnitToggleGroup'
import {
  AudioLines,
  CornerUpLeft,
  LogOut,
  MessageCircle,
  Play,
} from 'lucide-react'
import { RefObject, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'

export default function Lobby() {
  const lobbyPlayers = useAppSelector((state) => state.lobbyPlayers.value)
  const round = useAppSelector((state) => state.round.value)
  const stage = useAppSelector((state) => state.stage.value)
  const user = useAppSelector((state) => state.user.value)
  const messages = useAppSelector((state) => state.messages.value)
  const device = useAppSelector((state) => state.device.value)
  const chatMobileModal = useAppSelector((state) => state.chatMobileModal.value)
  const leaveButtonRef: RefObject<HTMLButtonElement | null> = useRef(null)
  const scrollAreaRef: RefObject<HTMLDivElement | null> = useOutletContext()
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const repeatSoundForRound = useLobbyAudio()

  const randomBg = useMemo(() => {
    const bgKeys = Object.keys(bgLobby) as Array<keyof typeof bgLobby>
    const key = bgKeys[Math.floor(Math.random() * bgKeys.length)]
    return key === undefined ? undefined : bgLobby[key]
  }, [])

  const unreadCount = useMemo(
    () => messages.reduce((total, message) => total + Number(!message.isSeen), 0),
    [messages]
  )

  useEffect(() => {
    if (stage === 'init') {
      navigate('/', { replace: true })
    }
    if (leaveButtonRef.current) leaveButtonRef.current.disabled = false
  }, [])

  function onLeaveButtonHandler() {
    if (!user.role) return
    if (leaveButtonRef.current) leaveButtonRef.current.disabled = true
    socket.emit('leaveLobby', user.id, user.role)
    dispatch(setRole(null))
    dispatch(setChosenUnit(''))
  }

  function onStart() {
    socket.emit('startGame')
  }

  function onToLobby() {
    socket.emit('toLobby')
  }

  function onOpenChat() {
    dispatch(setChatMobileModal(true))
  }

  return (
    <div className="relative flex grow flex-col justify-center items-center bg-background">
      <div
        className="fixed right-0 top-0 size-full bg-cover bg-center mix-blend-soft-light"
        style={{
          backgroundImage: `url(${randomBg})`,
        }}
      ></div>
      <div className="w-full h-20" aria-hidden="true"></div>
      <button
        ref={leaveButtonRef}
        className="fixed z-20 top-5 left-5 flex items-center gap-2 bg-danger hover:bg-danger-hover disabled:bg-muted transition-colors p-2 rounded-lg"
        onClick={onLeaveButtonHandler}
      >
        <p>Leave</p>
        <LogOut />
      </button>
      {device !== 'mobile' ? (
        <LobbyChat ref={scrollAreaRef} className="fixed z-20 bottom-5 left-5" />
      ) : (
        <button
          className="fixed z-20 bottom-3 left-3 size-12 p-2 rounded-full transition-colors hover:bg-muted/30"
          onClick={onOpenChat}
          aria-label="Open chat"
        >
          <MessageCircle className="size-full stroke-accent" />
          {unreadCount > 0 && (
            <div className="absolute top-2 right-1 w-5 aspect-square rounded-full bg-danger text-xs font-semibold text-center content-center">
              {unreadCount <= UNREAD_BADGE_LIMIT ? unreadCount : `${UNREAD_BADGE_LIMIT}+`}
            </div>
          )}
        </button>
      )}

      {chatMobileModal && <MobileModalChat ref={scrollAreaRef} />}
      <div className="grow flex flex-col gap-2 justify-center items-center px-2">
        {stage === 'game' && (
          <div className="relative z-10">
            <p className="text-xl font-bold text-center">
              Round: {round.currentRound}
            </p>
            {round.started && (
              <>
                <p className="text-xl font-bold text-center">
                  Time left: {round.timeLeft}
                </p>
                <button
                  onClick={repeatSoundForRound}
                  className="bg-alert hover:bg-alert-hover p-2 rounded-lg flex justify-between items-center gap-2"
                >
                  <p>Repeat sound</p>
                  <AudioLines />
                </button>
              </>
            )}
          </div>
        )}
        {lobbyPlayers.length !== 0 && stage !== 'results' && (
          <AccordionLobbyPlayers />
        )}
        {lobbyPlayers.length !== 0 && stage === 'results' && <LobbyPlayers />}
        {stage === 'lobby' && <ShareCopyButton />}
        {user.role === 'host' && stage === 'lobby' && (
          <button
            className="relative z-10 flex items-center gap-2 bg-success hover:bg-success-hover transition-colors p-2 rounded-lg"
            onClick={onStart}
          >
            <span>Start</span>
            <Play className="size-5" />
          </button>
        )}
        {user.role === 'host' && stage === 'results' && (
          <button
            className="relative z-10 flex items-center gap-2 bg-success hover:bg-success-hover transition-colors p-2 rounded-lg"
            onClick={onToLobby}
          >
            <CornerUpLeft className="size-5" />
            <span>To lobby</span>
          </button>
        )}
        {stage === 'results' && user.role === 'player' && (
          <p className="relative z-10">
            Waiting for host to return to lobby...
          </p>
        )}
        {stage === 'game' && <UnitToggleGroup />}
      </div>
      <div className="w-full h-18" aria-hidden="true"></div>
    </div>
  )
}
