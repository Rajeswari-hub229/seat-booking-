import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { pageHead } from '@/lib/page-head';
import { useAccount } from '@/components/booking/auth-context';
export const Route = createFileRoute('/auth')({ head: () => pageHead('Sign in', 'Sign in or create a Seatwise account to reserve seats and manage your bookings.'), component: AuthPage });
function AuthPage() {
  const { user } = useAccount();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    const form = new FormData(e.currentTarget); const email = String(form.get('email')), password = String(form.get('password'));
    try {
      if (mode === 'forgot') { const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` }); if (result.error) throw result.error; setNotice('Check your email for a password reset link.'); }
      else if (mode === 'signup') { const result = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } }); if (result.error) throw result.error; if (result.data.session) await navigate({ to: '/' }); else setNotice('Check your email to confirm your account, then sign in.'); }
      else { const result = await supabase.auth.signInWithPassword({ email, password }); if (result.error) throw result.error; await navigate({ to: '/' }); }
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.'); }
    finally { setBusy(false); }
  }
  async function social(provider: 'google' | 'lovable') { setBusy(true); setError(''); try { const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin }); if (result.error) { setError(result.error.message); return; } if (!result.redirected) await navigate({ to: '/' }); } catch { setError('Unable to sign in. Please try again.'); } finally { setBusy(false); } }
  if (user) return <main className="page-width auth-page"><div className="auth-heading"><h1>You’re signed in.</h1><p>Your next experience is waiting.</p></div><Button asChild className="w-full"><Link to="/">Explore events <ArrowRight /></Link></Button></main>;
  return <main className="page-width auth-page"><div className="auth-heading"><span className="eyebrow justify-center">Your next good plan</span><h1>{mode === 'signup' ? 'Save yourself a seat.' : mode === 'forgot' ? 'Reset your password.' : 'Welcome back.'}</h1><p>{mode === 'signup' ? 'Good experiences start with a Seatwise account.' : mode === 'forgot' ? 'We’ll email you a secure reset link.' : 'Sign in and make room for something memorable.'}</p></div>{mode !== 'forgot' && <><div className="auth-social"><Button variant="google" className="h-11" disabled={busy} onClick={() => social('google')}><GoogleLogo />Continue with Google</Button><Button variant="outline" className="h-11" disabled={busy} onClick={() => social('lovable')}><LovableMark />Continue with Lovable</Button></div><div className="auth-divider"><span>or continue with email</span></div></>}<form className="form-stack" onSubmit={submit}><label>Email address<Input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={255} required /></label>{mode !== 'forgot' && <label>Password<Input name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} maxLength={128} placeholder="At least 8 characters" required /></label>}{mode === 'signin' && <Button type="button" variant="link" size="sm" className="justify-self-end -mt-3 p-0" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}>Forgot password?</Button>}{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="modal-note" role="status"><Mail className="inline size-4 mr-2" />{notice}</p>}<Button disabled={busy} className="h-11" type="submit">{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}<ArrowRight /></Button></form><div className="auth-switch">{mode === 'signin' ? 'New around here?' : 'Already have an account?'}<Button variant="link" size="sm" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setNotice(''); }}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</Button></div></main>;
}
function GoogleLogo() { return <svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>; }
