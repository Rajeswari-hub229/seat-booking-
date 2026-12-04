import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { pageHead } from '@/lib/page-head';
import { useAccount } from '@/components/booking/auth-context';
export const Route = createFileRoute('/reset-password')({ head: () => pageHead('Reset password', 'Securely reset your Seatwise account password.'), component: ResetPassword });
function ResetPassword() {
  const { recovery: recoverySession } = useAccount();
  const [valid, setValid] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [error, setError] = useState('');
  useEffect(() => { const recovery = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'; if (recovery || recoverySession) { void supabase.auth.getUser().then(({ data }) => setValid(!!data.user)); } }, [recoverySession]);
  async function submit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setError(''); const f = new FormData(e.currentTarget); if (f.get('password') !== f.get('confirm')) { setError('Passwords do not match'); setBusy(false); return; } const { error: err } = await supabase.auth.updateUser({ password: String(f.get('password')) }); if (err) setError(err.message); else setDone(true); setBusy(false); }
  return <main className="page-width auth-page"><div className="auth-heading"><h1>Reset your password.</h1><p>{done ? 'Your password has been updated.' : 'Choose a new password for your account.'}</p></div>{done ? <Button asChild className="w-full"><Link to="/auth">Return to sign in</Link></Button> : valid ? <form className="form-stack" onSubmit={submit}><label>New password<Input type="password" name="password" minLength={8} maxLength={128} required /></label><label>Confirm new password<Input type="password" name="confirm" minLength={8} maxLength={128} required /></label>{error && <p role="alert" className="form-error">{error}</p>}<Button disabled={busy}>{busy ? 'Updating…' : 'Update password'}</Button></form> : <><p className="modal-note mb-5">Open the password reset link from your email. If it has expired, request a new link.</p><Button asChild className="w-full"><Link to="/auth">Back to sign in</Link></Button></>}</main>;
}
