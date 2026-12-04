import Link from 'next/link'
import { ReactNode } from 'react'

interface AuthShellProps {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}

/**
 * THE SIGN-IN PAGES ARE THEIR OWN FULL PAGE (Mike 2026-12-03: "make sure that the login screen is on it's own full page.
 * Image on one side and login on the other"). Left: the 0nCore visual (the brand grid animation, logo and what 0nCore
 * does). Right: the form. Under 1024 px the visual folds away and the form fills the screen with the logo above it.
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-screen bg-[#0d1117] font-sans text-white antialiased lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden border-r border-white/[0.06] lg:block" aria-hidden>
        <video className="absolute inset-0 h-full w-full object-cover opacity-60" src="/brand/grid-bg.mp4" autoPlay muted loop playsInline poster="/brand/oncore-hero.jpg" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0d1117]/40 via-[#0d1117]/70 to-[#0d1117]" />
        <div className="absolute -left-24 top-1/3 h-96 w-96 rounded-full bg-[#6EE05A]/[0.12] blur-3xl" />
        <div className="relative z-10 flex h-full flex-col justify-between p-12 xl:p-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/0ncore-logo-dark.png" alt="" className="h-10 w-auto self-start" />
          <div className="max-w-md">
            <h2 className="text-4xl font-black leading-tight tracking-tight xl:text-5xl">Run every client from <span className="text-[#6EE05A]">one chat.</span></h2>
            <ul className="mt-8 space-y-4 text-base text-white/75">
              <li className="flex gap-3"><span className="mt-2 h-2 w-2 flex-none rounded-full bg-[#6EE05A]" />0nCore plans the work and prices it.</li>
              <li className="flex gap-3"><span className="mt-2 h-2 w-2 flex-none rounded-full bg-[#6EE05A]" />It runs once you approve, never before.</li>
              <li className="flex gap-3"><span className="mt-2 h-2 w-2 flex-none rounded-full bg-[#6EE05A]" />Your CRM, your apps and your AI in one place.</li>
            </ul>
          </div>
          <p className="text-sm text-white/40">0nCore · the AI agency CRM</p>
        </div>
      </aside>

      <main className="relative flex min-h-screen flex-col items-center justify-center px-6 py-12 sm:px-10">
        <Link href="/" aria-label="0nCore home" className="mb-10 lg:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/0ncore-logo-dark.png" alt="0nCore" className="h-10 w-auto" />
        </Link>
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h1 className="text-3xl font-black tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-white/55">{subtitle}</p>}
          </div>
          {children}
          {footer && <div className="mt-8 text-sm text-white/50">{footer}</div>}
        </div>
      </main>
    </div>
  )
}

export function AuthInput({
  id,
  label,
  icon,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string
  icon?: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-300">
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40">
            {icon}
          </span>
        )}
        <input
          id={id}
          {...props}
          className={`w-full rounded-lg border border-white/15 bg-white/[0.03] ${icon ? 'pl-10' : 'pl-3'} pr-3 py-2.5 text-sm text-white placeholder:text-white/35 outline-none transition-colors focus:border-[#7ed957]/50 focus:bg-white/[0.05] ${props.className || ''}`}
        />
      </div>
    </div>
  )
}

export function AuthButton({
  loading,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className="w-full rounded-lg bg-[#7ed957] px-4 py-2.5 text-sm font-bold text-[#020810] shadow-[0_0_32px_rgba(126,217,87,0.4)] transition-all hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {loading ? 'Working…' : children}
    </button>
  )
}

export function AuthError({ message }: { message: string }) {
  if (!message) return null
  return (
    <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
      {message}
    </div>
  )
}

export function AuthDivider({ label = 'or' }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3">
      <div className="h-px flex-1 bg-white/10" />
      <span className="text-xs uppercase tracking-wider text-white/45">{label}</span>
      <div className="h-px flex-1 bg-white/10" />
    </div>
  )
}

export function OAuthButton({
  provider,
  onClick,
  disabled,
}: {
  provider: 'google' | 'linkedin' | 'slack'
  onClick: () => void
  disabled?: boolean
}) {
  const labels = { google: 'Continue with Google', linkedin: 'Continue with LinkedIn', slack: 'Continue with Slack' }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-[#7ed957]/40 hover:bg-white/[0.05] disabled:opacity-50"
    >
      <ProviderIcon provider={provider} />
      <span>{labels[provider]}</span>
    </button>
  )
}

function ProviderIcon({ provider }: { provider: 'google' | 'linkedin' | 'slack' }) {
  if (provider === 'google') {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.56c2.08-1.92 3.28-4.74 3.28-8.1Z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.56-2.77c-.99.66-2.25 1.06-3.72 1.06-2.86 0-5.28-1.93-6.14-4.52H2.18v2.84A11 11 0 0 0 12 23Z"/>
        <path fill="#FBBC05" d="M5.86 14.12A6.6 6.6 0 0 1 5.5 12c0-.74.13-1.46.36-2.12V7.04H2.18A11 11 0 0 0 1 12c0 1.78.42 3.46 1.18 4.96l3.68-2.84Z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.65l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.04l3.68 2.84C6.72 7.31 9.14 5.38 12 5.38Z"/>
      </svg>
    )
  }
  if (provider === 'linkedin') {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#0A66C2" d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.36V9h3.41v1.56h.05a3.74 3.74 0 0 1 3.37-1.85c3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0Z"/>
      </svg>
    )
  }
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#E01E5A" d="M5 15a2 2 0 1 1 2-2v2H5Zm1 0a2 2 0 1 1 4 0v5a2 2 0 1 1-4 0v-5Z"/>
      <path fill="#36C5F0" d="M9 5a2 2 0 1 1 2 2H9V5Zm0 1a2 2 0 1 1 0 4H4a2 2 0 1 1 0-4h5Z"/>
      <path fill="#2EB67D" d="M19 9a2 2 0 1 1-2 2v-2h2Zm-1 0a2 2 0 1 1-4 0V4a2 2 0 1 1 4 0v5Z"/>
      <path fill="#ECB22E" d="M15 19a2 2 0 1 1-2-2h2v2Zm0-1a2 2 0 1 1 0-4h5a2 2 0 1 1 0 4h-5Z"/>
    </svg>
  )
}
