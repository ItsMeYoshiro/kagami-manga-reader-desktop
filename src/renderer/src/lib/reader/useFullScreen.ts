import { useCallback, useEffect, useState } from 'react'
import { platform } from '@/platform'

/**
 * Whether the window is full screen, and a way to change it.
 *
 * The state is the window's, reported back, rather than whatever was last
 * asked for: F11 in the window menu changes it without going through here, and
 * the OS is free to refuse.
 */
export function useFullScreen(): [boolean, (enabled: boolean) => void] {
  const [fullScreen, setFullScreenState] = useState(false)

  useEffect(() => {
    let alive = true
    const off = platform.onFullScreenChanged((value) => {
      if (alive) setFullScreenState(value)
    })
    void platform
      .isFullScreen()
      .then((value) => {
        if (alive) setFullScreenState(value)
      })
      .catch(() => {
        /* no answer: assume windowed, which is the safe way to be wrong */
      })
    return () => {
      alive = false
      off()
    }
  }, [])

  const setFullScreen = useCallback((enabled: boolean) => {
    void platform.setFullScreen(enabled).catch(() => {
      /* refused; the state above simply does not change */
    })
  }, [])

  return [fullScreen, setFullScreen]
}
