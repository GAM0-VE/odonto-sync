import { useCallback, useEffect, useState } from 'react'

function checkStandaloneMode() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

function checkIosSafari() {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent || ''
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1)
  if (!isIosDevice) return false

  // Excluye navegadores alternativos en iOS que no muestran "Agregar a pantalla de inicio" igual que Safari
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
  const isWebKit = /WebKit/i.test(ua)
  return isWebKit && !isOtherIosBrowser
}

/**
 * Hook para gestionar la instalación progresiva (PWA) en PC, Android y Safari iOS.
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [isStandalone, setIsStandalone] = useState(() => checkStandaloneMode())
  const [isIosSafari] = useState(() => checkIosSafari())

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault()
      setDeferredPrompt(event)
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsStandalone(true)
    }

    const handleDisplayModeChange = (event) => {
      if (event.matches) {
        setDeferredPrompt(null)
        setIsStandalone(true)
      } else {
        setIsStandalone(checkStandaloneMode())
      }
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange)
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    setDeferredPrompt(null)
    return choice?.outcome === 'accepted'
  }, [deferredPrompt])

  return {
    canInstall: Boolean(deferredPrompt) && !isStandalone,
    isIosSafari: isIosSafari && !isStandalone,
    isStandalone,
    promptInstall,
  }
}
