import { useCallback, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock3, MapPin, Minus, Plus, Ticket } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cancelReservation, confirmHold, placeHold } from '@/lib/booking.functions';
import { holdSchema, type BookingEvent, type Hold } from '@/lib/booking-schemas';
import { eventDate, eventTime } from '@/lib/event-catalogue';
import { useAccount } from './auth-context';
import { Countdown } from './countdown';

export function ReserveDialog({ event, onClose }: { event: BookingEvent | null; onClose: () => void }) {
  const { user } = useAccount();
  const [seats, setSeats] = useState(1);
  const [hold, setHold] = useState<Hold | null>(null);
  const [key, setKey] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const holdFn = useServerFn(placeHold), confirmFn = useServerFn(confirmHold), cancelFn = useServerFn(cancelReservation);
  const qc = useQueryClient();
  const invalidate = () => { void qc.invalidateQueries({ queryKey: ['events'] }); void qc.invalidateQueries({ queryKey: ['reservations'] }); };
  const expire = useCallback(() => { setExpired(true); void qc.invalidateQueries({ queryKey: ['events'] }); void qc.invalidateQueries({ queryKey: ['reservations'] }); }, [qc]);
  const close = () => { if (busy) return; setSeats(1); setHold(null); setBookingId(''); setExpired(false); setError(''); onClose(); };
  async function reserve() {
    if (!event) return;
    setBusy(true); setError('');
    try { const input = holdSchema.parse({ eventId: event.id, seats }); const result = await holdFn({ data: input }); setHold(result); setKey(crypto.randomUUID()); invalidate(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not reserve seats. Please try again.'); }
    finally { setBusy(false); }
  }
  async function confirm() {
    if (!hold) return;
    setBusy(true); setError('');
    try { const result = await confirmFn({ data: { holdId: hold.id, idempotencyKey: key } }); setBookingId(result.id); invalidate(); toast.success('You’re booked!'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not confirm. Retry to check your booking.'); }
    finally { setBusy(false); }
  }
  async function release() {
    if (!hold) return;
    setBusy(true); setError('');
    try { await cancelFn({ data: { id: hold.id, kind: 'hold' } }); invalidate(); toast.success('Seats released'); setHold(null); setExpired(false); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not release seats'); }
    finally { setBusy(false); }
  }
  return <Dialog open={!!event} onOpenChange={open => { if (!open) close(); }}><DialogContent><DialogHeader><DialogTitle>{bookingId ? 'You’re on the guest list.' : hold ? 'Your seats are on hold' : event?.name}</DialogTitle><DialogDescription>{bookingId ? 'Your booking is confirmed. See you there!' : `${event ? eventDate(event.starts_at) : ''} · ${event ? eventTime(event.starts_at) : ''} IST`}</DialogDescription></DialogHeader>
    {event && <div className="event-line"><MapPin />{event.venue}</div>}
    {!user ? <><p className="modal-note">Sign in to see live availability and reserve your seats.</p><Button asChild><Link to="/auth">Sign in to reserve <ArrowRight /></Link></Button></> : bookingId ? <><div className="flex items-center gap-3 text-primary"><CheckCircle2 className="size-8" /><span>{hold?.seats} {hold?.seats === 1 ? 'seat' : 'seats'} confirmed</span></div><p className="text-xs text-muted-foreground">Booking reference: {bookingId.slice(0, 8).toUpperCase()}</p><Button asChild onClick={close}><Link to="/my-bookings">View my bookings <ArrowRight /></Link></Button></> : hold ? <><div className="hold-timer"><span className="flex items-center gap-2 text-sm"><Clock3 />{expired ? 'Hold expired' : `${hold.seats} seats reserved`}</span><Countdown expiresAt={hold.expires_at} serverNow={hold.server_now} onExpire={expire} /></div><p className="text-xs text-muted-foreground">{expired ? 'These seats have returned to availability.' : 'Confirm before the timer ends to keep your seats.'}</p><Button disabled={busy || expired} onClick={confirm}>{busy ? 'Confirming…' : 'Confirm booking'} <CheckCircle2 /></Button><Button variant="outline" disabled={busy} onClick={release}>{expired ? 'Choose seats again' : 'Release seats'}</Button><label className="form-stack text-xs">Idempotency key<Input aria-label="Idempotency key" value={key} readOnly /></label></> : <><div className="seat-stepper"><div><p className="font-semibold text-sm">How many seats?</p><p className="text-xs text-muted-foreground mt-1">{event?.available} available · {event?.capacity} total</p></div><div className="seat-stepper-controls"><Button variant="outline" size="icon" aria-label="Remove a seat" disabled={seats <= 1} onClick={() => setSeats(n => n - 1)}><Minus /></Button><span className="seat-count">{seats}</span><Button variant="outline" size="icon" aria-label="Add a seat" disabled={seats >= (event?.available ?? 0)} onClick={() => setSeats(n => n + 1)}><Plus /></Button></div></div><div className="modal-note flex gap-2 items-center"><Clock3 className="size-4" />Your seats will be held for 2 minutes.</div><Button disabled={busy || (event?.available ?? 0) < seats} onClick={reserve}>{busy ? 'Reserving…' : 'Hold seats'} <Ticket /></Button></>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </DialogContent></Dialog>;
}
