import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Compass, LogOut, Plus, ShieldCheck, Ticket, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAccount } from './auth-context';
export function SiteHeader() {
  const { user, ready } = useAccount();
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() { await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); await navigate({ to: '/auth', replace: true }); }
  return <header className="site-header"><div className="page-width header-inner"><Link to="/" className="brand" aria-label="Seatwise home"><Ticket className="brand-icon" strokeWidth={2.4} />seatwise<span className="text-primary">.</span></Link><nav className="nav-links" aria-label="Main navigation"><Link to="/" className="nav-link" data-active={pathname === '/'}><Compass className="size-4" />Explore events</Link><Link to="/my-bookings" className="nav-link" data-active={pathname === '/my-bookings'}><Ticket className="size-4" />My bookings</Link></nav><div className="header-actions"><Button variant="outline" size="sm" asChild><Link to="/create-event"><Plus /><span className="create-label">Create event</span></Link></Button>{ready && user ? <><span className="account-initial" title="Your account">{user.email?.charAt(0).toUpperCase() ?? 'U'}</span><Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut /></Button></> : <Button size="sm" asChild><Link to="/auth">Sign in <ArrowUpRight /></Link></Button>}</div></div></header>;
}
export function SiteFooter() { return <footer className="site-footer"><div className="page-width footer-inner"><span className="font-semibold">A seat for every good experience.</span><span className="footer-note"><ShieldCheck className="size-4 text-primary" />Your seat. Yours to keep.</span><span>© 2026 Seatwise</span></div></footer>; }
