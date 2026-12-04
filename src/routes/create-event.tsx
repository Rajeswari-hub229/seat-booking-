import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Plus, CalendarPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAccount } from '@/components/booking/auth-context';
import { createEvent } from '@/lib/booking.functions';
import { categories, eventSchema } from '@/lib/booking-schemas';
import { pageHead } from '@/lib/page-head';
export const Route = createFileRoute('/create-event')({ head: () => pageHead('Create an event', 'Organise a limited-capacity event on Seatwise and set its fixed seat capacity.'), component: CreateEventPage });
function CreateEventPage() {
  const { user, ready } = useAccount(); const createFn = useServerFn(createEvent); const qc = useQueryClient(); const navigate = useNavigate();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setError(''); const f = new FormData(e.currentTarget); try { const input = eventSchema.parse({ name: f.get('name'), capacity: Number(f.get('capacity')), category: f.get('category'), startsAt: new Date(`${f.get('date')}T${f.get('time')}:00+05:30`).toISOString(), venue: f.get('venue'), description: f.get('description') }); await createFn({ data: input }); await qc.invalidateQueries({ queryKey: ['events'] }); toast.success('Your event is ready for bookings'); await navigate({ to: '/' }); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create event'); } finally { setBusy(false); } }
  return <main className="page-width max-w-2xl"><div className="intro"><div className="eyebrow">Bring people together</div><h1 className="page-title">Create an event.</h1><p className="intro-copy">A good plan starts here. Set the details and make room for your guests.</p></div>{!ready ? <div className="skeleton-block" /> : !user ? <div className="empty-state"><CalendarPlus /><h2>Your event starts with an account.</h2><p>Sign in to create an event and welcome your guests.</p><Button asChild><Link to="/auth">Sign in <ArrowRight /></Link></Button></div> : <form className="form-stack pb-16" onSubmit={submit}><label>Event name<Input name="name" placeholder="Give your gathering a name" maxLength={120} required /></label><div className="form-grid"><label>Category<select name="category" className="filter-select">{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>Seat capacity<Input name="capacity" type="number" min={1} max={100000} step={1} placeholder="e.g. 50" required /></label></div><div className="form-grid"><label>Date (IST)<Input name="date" type="date" required /></label><label>Start time (IST)<Input name="time" type="time" required /></label></div><label>Venue<Input name="venue" placeholder="Venue name · City" maxLength={160} required /></label><label>About the event<Textarea name="description" rows={4} maxLength={2000} placeholder="What can your guests look forward to?" /></label><div className="modal-note">Seat capacity is fixed once your event is created.</div>{error && <p className="form-error" role="alert">{error}</p>}<Button disabled={busy} type="submit" className="justify-self-start h-11">{busy ? 'Creating…' : 'Create event'}<Plus /></Button></form>}</main>;
}
