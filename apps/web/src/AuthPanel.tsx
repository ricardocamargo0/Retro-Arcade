/**
 * RESPONSABILIDADE: Interface de autenticação. Recebe os dados do formulário e comunica login/cadastro/logout à API.
 */

import { useState, type FormEvent } from 'react'
import { apiRequest, type AuthUser } from './lib/api'

type Props = {
  user: AuthUser | null
  onAuthenticated: (user: AuthUser) => void
  onLogout: () => void
  onClose: () => void
}

export function AuthPanel({ user, onAuthenticated, onLogout, onClose }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const payload = await apiRequest<{ user: AuthUser }>(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(
          mode === 'register' ? { displayName, email, password } : { email, password },
        ),
      })
      onAuthenticated(payload.user)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Erro inesperado.')
    } finally {
      setBusy(false)
    }
  }

  const logout = async () => {
    setBusy(true)
    try {
      await apiRequest<void>('/auth/logout', { method: 'POST' })
      onLogout()
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível sair.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="auth-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" onClick={onClose} aria-label="Fechar">
          ×
        </button>
        <span className="eyebrow">RETRO ARCADE / PLAYER ACCOUNT</span>
        {user ? (
          <>
            <div className="auth-avatar">{user.displayName.slice(0, 1).toUpperCase()}</div>
            <h2 id="auth-title">Olá, {user.displayName}!</h2>
            <p className="auth-description">{user.email}</p>
            <p className="auth-description">Sua sessão está protegida por cookie HttpOnly.</p>
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            <button className="button-primary auth-submit" disabled={busy} onClick={logout}>
              {busy ? 'Aguarde...' : 'Sair da conta'}
            </button>
          </>
        ) : (
          <>
            <h2 id="auth-title">
              {mode === 'login' ? 'Continue sua jornada.' : 'Crie sua conta.'}
            </h2>
            <p className="auth-description">
              {mode === 'login'
                ? 'Entre para salvar seus recordes e acompanhar o ranking.'
                : 'Seus recordes ficarão vinculados ao seu perfil.'}
            </p>
            <form onSubmit={submit} className="auth-form">
              {mode === 'register' && (
                <label>
                  Nome de jogador
                  <input
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    minLength={2}
                    maxLength={30}
                    autoComplete="nickname"
                    required
                    placeholder="Como quer aparecer?"
                  />
                </label>
              )}
              <label>
                E-mail
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  maxLength={254}
                  required
                  placeholder="voce@email.com"
                />
              </label>
              <label>
                Senha
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'login' ? 1 : 10}
                  maxLength={72}
                  required
                  placeholder={mode === 'login' ? 'Sua senha' : 'Mínimo de 10 caracteres'}
                />
              </label>
              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}
              <button className="button-primary auth-submit" disabled={busy}>
                {busy ? 'Aguarde...' : mode === 'login' ? 'Entrar na conta' : 'Criar conta'}
              </button>
            </form>
            <button
              className="auth-switch"
              onClick={() => {
                setMode((value) => (value === 'login' ? 'register' : 'login'))
                setError('')
              }}
            >
              {mode === 'login'
                ? 'Ainda não tem conta? Criar agora'
                : 'Já tem uma conta? Fazer login'}
            </button>
          </>
        )}
      </section>
    </div>
  )
}
