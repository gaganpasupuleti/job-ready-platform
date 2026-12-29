import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/common/Button'
import { FieldLabel, Input } from '@/components/common/Field'
import { useAuth } from '@/hooks/useAuth'
import { useRegistrationOpen } from '@/hooks/useRegistrationOpen'
import { JOBS_ONBOARDING_KEY } from '@/components/navigation/navConfig'
import { googleDestination } from '@/lib/googleAuth'
import { DEV_AUTO_LOGIN } from '@/mocks/dev-auth'

type Props = {
  /** Path to return to after sign-in (e.g. current route). */
  from: string
}

/** Full-viewport sign-in overlay — used when a protected route needs auth. */
export function LoginWindow({ from }: Props) {
  const { login, loginWithGoogle } = useAuth()
  const registration = useRegistrationOpen()
  const navigate = useNavigate()
  const [email, setEmail] = useState(DEV_AUTO_LOGIN?.email ?? '')
  const [password, setPassword] = useState(DEV_AUTO_LOGIN?.password ?? '')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleGoogle = useCallback(
    async (credential: string) => {
      setLoading(true)
      setError(null)
      try {
        const response = await loginWithGoogle(credential)
        if (response.is_new_user) sessionStorage.setItem(JOBS_ONBOARDING_KEY, '1')
        navigate(googleDestination(Boolean(response.is_new_user), from), { replace: true })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Google sign-in failed')
      } finally {
        setLoading(false)
      }
    },
    [from, loginWithGoogle, navigate],
  )

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login({
        email: email.trim() || DEV_AUTO_LOGIN?.email || '',
        password: password || DEV_AUTO_LOGIN?.password || '',
      })
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-window-overlay" role="dialog" aria-modal="true" aria-labelledby="login-window-heading">
      <LoginWindowCard>
        <Link to="/" className="auth-shell-brand mb-4 inline-flex" aria-label="JobReady home">
          <Logo />
        </Link>
        <h2 id="login-window-heading">Sign in to JobReady</h2>
        <p className="auth-lead">Sign in to browse jobs, save roles, and track applications.</p>
        {DEV_AUTO_LOGIN ? (
          <p className="auth-dev-banner" role="status">
            Dev mode: credentials pre-filled.
          </p>
        ) : null}
        <div className="mt-4">
          <GoogleSignInButton disabled={loading} onCredential={handleGoogle} />
        </div>
        <p className="auth-divider" aria-hidden>
          or email
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="login-window-email">Email</FieldLabel>
            <Input
              id="login-window-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="login-window-password">Password</FieldLabel>
            <Input
              id="login-window-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error ? (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        {registration.open ? (
          <p className="auth-footer-link">
            No account? <Link to="/register">Create one</Link>
          </p>
        ) : (
          <p className="auth-footer-link text-[var(--color-text-muted)]">
            Registration is invite-only on live. Use operator-issued credentials.
          </p>
        )}
        <p className="auth-footer-link mt-2">
          <Link to={`/login?from=${encodeURIComponent(from)}`}>Full-page sign in</Link>
        </p>
      </LoginWindowCard>
    </div>
  )
}

function LoginWindowCard({ children }: { children: React.ReactNode }) {
  return <section className="login-window-card auth-shell-card">{children}</section>
}