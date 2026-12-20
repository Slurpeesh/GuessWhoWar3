import { useAppDispatch, useAppSelector } from '@/app/hooks/useActions'
import { MIN_ROUND_DURATION_SECONDS, MAX_ROUND_DURATION_SECONDS } from '@/app/lib/constants'
import { isValidRoundDuration } from '@/app/lib/roundDuration'
import { testDigits } from '@/app/lib/regex'
import { socket } from '@/app/socket'
import {
  setRoundDuration,
  setRoomId,
  setRoomMaxPlayers,
  setRoomRounds,
} from '@/app/store/slices/roomConfigSlice'
import { changeUserName, setRole } from '@/app/store/slices/userSlice'
import { Repeat } from 'lucide-react'
import { ChangeEvent, SubmitEvent, MouseEvent } from 'react'

export default function HostPage() {
  const user = useAppSelector((state) => state.user.value)
  const roomConfig = useAppSelector((state) => state.roomConfig.value)
  const dispatch = useAppDispatch()
  const invalidRoundDuration = !isValidRoundDuration(roomConfig.roundDuration)
  const hasErrors = user.name.length === 0
    || roomConfig.maxPlayers === 0
    || roomConfig.rounds === 0
    || invalidRoundDuration

  function onSubmitHandle(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (hasErrors) return
    socket.emit('hostGame', user.name, roomConfig)
    dispatch(setRole('host'))
  }

  function onChangeName(e: ChangeEvent<HTMLInputElement>) {
    dispatch(changeUserName(e.target.value))
  }

  function onChangeRoomId(e: ChangeEvent<HTMLInputElement>) {
    dispatch(setRoomId(e.target.value))
  }

  function onChangeRounds(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    if (!testDigits(value)) {
      e.target.value = value.slice(0, -1)
    }
    const rounds = Number(e.target.value)
    dispatch(setRoomRounds(rounds))
  }

  function onChangeMaxPlayers(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    if (!testDigits(value)) {
      e.target.value = value.slice(0, -1)
    }
    const maxPlayers = Number(e.target.value)
    dispatch(setRoomMaxPlayers(maxPlayers))
  }

  function onRegenerateButtonClick(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault()
    dispatch(setRoomId(Date.now().toString()))
  }

  return (
    <div className="relative z-10 flex flex-col justify-center items-center gap-2 md:gap-5">
      <h2 className="text-3xl font-bold">Host new lobby</h2>
      <form
        onSubmit={(e) => onSubmitHandle(e)}
        className="flex flex-col gap-2 md:gap-5 items-center text-xl font-medium"
      >
        {hasErrors && (
          <div className="min-h-0 text-base md:text-xl font-semibold text-danger-hover">
            {user.name.length === 0 && <p>Name is empty</p>}
            {roomConfig.maxPlayers === 0 && (
              <p>Max players must be at least 1</p>
            )}
            {roomConfig.rounds === 0 && <p>Rounds must be at least 1</p>}
            {invalidRoundDuration && (
              <p>Round time must be a whole number between {MIN_ROUND_DURATION_SECONDS} and {MAX_ROUND_DURATION_SECONDS} seconds</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 md:gap-5">
          <label className="content-center text-base md:text-lg" htmlFor="name">
            Your name:
          </label>
          <input
            className="col-span-2 ml-2 rounded-md p-1 bg-muted autofill:bg-red-500!"
            id="name"
            type="text"
            value={user.name}
            maxLength={20}
            onChange={(e) => onChangeName(e)}
          />
          <label
            className="content-center text-base md:text-lg"
            htmlFor="roomId"
          >
            Room ID:
          </label>
          <div className="col-span-2 ml-2 rounded-md p-1 flex bg-muted">
            <input
              id="roomId"
              className="bg-muted w-full"
              type="text"
              value={roomConfig.id}
              onChange={(e) => onChangeRoomId(e)}
              disabled
            />
            <button onClick={(e) => onRegenerateButtonClick(e)}>
              <Repeat />
            </button>
          </div>

          <label
            className="content-center text-base md:text-lg"
            htmlFor="rounds"
          >
            Rounds:
          </label>
          <input
            className="col-span-2 ml-2 rounded-md p-1 bg-muted"
            id="rounds"
            type="text"
            value={roomConfig.rounds}
            maxLength={2}
            onChange={(e) => onChangeRounds(e)}
          />
          <label
            className="content-center text-base md:text-lg"
            htmlFor="maxPlayers"
          >
            Max players:
          </label>
          <input
            className="col-span-2 ml-2 rounded-md p-1 bg-muted"
            id="maxPlayers"
            type="text"
            value={roomConfig.maxPlayers}
            maxLength={2}
            onChange={(e) => onChangeMaxPlayers(e)}
          />
          <label className="content-center text-base md:text-lg" htmlFor="roundDuration">
            Round time (seconds):
          </label>
          <input
            className="col-span-2 ml-2 rounded-md p-1 bg-muted"
            id="roundDuration"
            type="number"
            min={MIN_ROUND_DURATION_SECONDS}
            max={MAX_ROUND_DURATION_SECONDS}
            step={1}
            required
            value={roomConfig.roundDuration || ''}
            onChange={(event) => dispatch(setRoundDuration(Number(event.target.value)))}
          />
        </div>
        <button className="bg-accent text-foreground-within-accent rounded-md p-2 hover:bg-accent-hover transition-colors w-1/2">
          Host
        </button>
      </form>
    </div>
  )
}
