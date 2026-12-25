import { useState, type FormEvent } from 'react'
import { Info, Loader2, Lock, User } from 'lucide-react'
import { ApiError, login, register } from '../services/api'
import { Logo } from './Header'

export function AuthScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setIsBusy(true)
    try {
      await (isRegister ? register : login)(username.trim(), password)
      onAuthenticated()
    } catch (err) {
      const isOffline = err instanceof ApiError && (err.status === 0 || err.status >= 500)
      if (isOffline) setError('Sunucuya ulaşılamıyor. Birazdan tekrar deneyin.')
      else setError(isRegister ? 'Kayıt başarısız. Kullanıcı adı alınmış olabilir.' : 'Kullanıcı adı veya şifre hatalı.')
      setIsBusy(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="panel w-full max-w-md space-y-6 p-6 sm:p-8">
        <div className="flex flex-col items-center gap-2 text-xl">
          <h1><Logo /></h1>
          <p className="text-sm text-text-muted">Sanal bakiyeyle kaldıraçlı kripto işlem simülatörü</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs text-text-muted">Kullanıcı adı</span>
            <span className="relative block">
              <User size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-text-muted" />
              <input required autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="field py-3 pl-10" />
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-text-muted">Şifre</span>
            <span className="relative block">
              <Lock size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-text-muted" />
              <input required type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} className="field py-3 pl-10" />
            </span>
          </label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={isBusy} className="btn w-full bg-primary py-3 text-base text-white">
            {isBusy && <Loader2 size={18} className="animate-spin" />}
            {isRegister ? 'Hesap oluştur' : 'Giriş yap'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setIsRegister(!isRegister)
            setError('')
          }}
          className="block w-full text-center text-sm text-text-muted underline hover:text-primary"
        >
          {isRegister ? 'Zaten hesabın var mı? Giriş yap' : 'Hesabın yok mu? Kayıt ol'}
        </button>

        <aside className="rounded-lg border border-border p-4 text-xs leading-relaxed text-text-muted">
          <h2 className="mb-1 flex items-center gap-2 font-bold text-primary"><Info size={14} /> YASAL UYARI</h2>
          Bu uygulama yalnızca eğitim amaçlı bir <strong>simülasyondur</strong>. Tüm fonlar, varlıklar ve işlemler <strong>sanaldır</strong>;
          gerçek para söz konusu değildir ve gerçek finansal işlem yapılmaz. Buradaki performans gerçek işlemlerdeki sonuçları garanti etmez.
          Bu platform finansal tavsiye vermez.
        </aside>
      </div>
    </main>
  )
}
