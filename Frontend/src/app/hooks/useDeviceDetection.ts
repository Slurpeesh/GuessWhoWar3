import { useEffect } from 'react'
import { useAppDispatch } from './useActions'
import {
  defineDevice,
  mediaDeviceQueries,
  mediaDeviceQueriesList,
  setDevice,
} from '../store/slices/deviceSlice'

export function useDeviceDetection() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const handler = () => {
      const matches = mediaDeviceQueriesList.map((query) => query.matches)
      dispatch(setDevice(defineDevice(matches)))
    }
    // Changes at the outer ranges also cover entering or leaving the tablet range.
    const observedQueries = [mediaDeviceQueries.mobile, mediaDeviceQueries.desktop]
    observedQueries.forEach((query) => query.addEventListener('change', handler))
    return () => {
      observedQueries.forEach((query) => query.removeEventListener('change', handler))
    }
  }, [dispatch])
}
