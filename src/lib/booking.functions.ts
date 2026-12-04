import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { bookingResultSchema, cancelSchema, confirmSchema, eventResultSchema, eventSchema, holdResultSchema, holdSchema, reservationsResultSchema } from './booking-schemas';
export const listEvents = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('list_events');
  if (error) throw new Error(error.message);
  return z.array(eventResultSchema).parse(data);
});
export const createEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input => eventSchema.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc('create_event', { p_name: data.name, p_capacity: data.capacity, p_category: data.category, p_starts_at: data.startsAt, p_venue: data.venue, p_description: data.description });
  if (result.error) throw new Error(result.error.message);
  return result.data;
});
export const placeHold = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input => holdSchema.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc('place_hold', { p_event_id: data.eventId, p_seats: data.seats });
  if (result.error) throw new Error(result.error.message);
  return holdResultSchema.parse(result.data);
});
export const confirmHold = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input => confirmSchema.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc('confirm_hold', { p_hold_id: data.holdId, p_idempotency_key: data.idempotencyKey });
  if (result.error) throw new Error(result.error.message);
  return bookingResultSchema.parse(result.data);
});
export const cancelReservation = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input => cancelSchema.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc('cancel_reservation', { p_id: data.id, p_kind: data.kind });
  if (result.error) throw new Error(result.error.message);
  return result.data;
});
export const myReservations = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('my_reservations');
  if (error) throw new Error(error.message);
  return reservationsResultSchema.parse(data);
});
