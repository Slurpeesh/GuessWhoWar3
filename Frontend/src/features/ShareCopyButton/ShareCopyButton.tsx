import { COPY_FEEDBACK_MS } from '@/app/lib/constants'
import { useAppSelector } from '@/app/hooks/useActions'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/Tooltip/Tooltip'
import { Copy, CopyCheck } from 'lucide-react'
import { RefObject, useEffect, useRef, useState } from 'react'

export default function ShareCopyButton() {
  const roomConfig = useAppSelector((state) => state.roomConfig.value)
  const [copied, setCopied] = useState(false)
  const timeoutID: RefObject<ReturnType<typeof setTimeout> | undefined> =
    useRef(undefined)

  useEffect(() => () => {
    clearTimeout(timeoutID.current)
  }, [])

  async function onCopyButtonClick() {
    try {
      await navigator.clipboard.writeText(roomConfig.id)
    } catch {
      setCopied(false)
      return
    }
    setCopied(true)
    if (timeoutID.current) {
      clearTimeout(timeoutID.current)
    }
    timeoutID.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
  }

  return (
    <TooltipProvider>
      <Tooltip open={copied ? true : undefined}>
        <TooltipTrigger className="relative z-10" asChild>
          <button
            className="rounded-md p-1 bg-muted flex justify-center items-center gap-2 font-bold"
            onClick={() => onCopyButtonClick()}
          >
            <p className="uppercase">Share: {roomConfig.id}</p>
            {copied ? <CopyCheck /> : <Copy />}
          </button>
        </TooltipTrigger>
        <TooltipContent className="relative z-10">
          <div>{copied ? 'Copied!' : 'Copy'}</div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
