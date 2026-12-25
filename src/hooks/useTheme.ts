import { useCallback, useEffect, useState } from 'react'

const KEY = 'theme'

export function useTheme() {
  const [isDark, setIsDark] = useState(() => localStorage.getItem(KEY) !== 'light')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    localStorage.setItem(KEY, isDark ? 'dark' : 'light')
  }, [isDark])

  return { isDark, toggleTheme: useCallback(() => setIsDark((value) => !value), []) }
}
