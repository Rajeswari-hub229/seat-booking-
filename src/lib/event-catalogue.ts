import music from '@/assets/music.jpg.asset.json';
import workshop from '@/assets/pottery.jpg.asset.json';
import travel from '@/assets/travel.jpg.asset.json';
import community from '@/assets/community.jpg.asset.json';
import type { BookingEvent } from './booking-schemas';
export function eventImage(category: string) { return ({ Music: music.url, Workshop: workshop.url, Travel: travel.url, Community: community.url } as Record<string, string>)[category] ?? community.url; }
const samples = [
  ['The Midnight Sessions',120,'Music','2026-12-18T19:00:00+05:30','The Courtyard · Hyderabad','An intimate evening of live indie music, good company, and new discoveries.'],
  ['Clay, Coffee & Conversation',24,'Workshop','2026-12-12T10:00:00+05:30','Studio Form · Hyderabad','Get your hands into clay in a relaxed, beginner-friendly pottery workshop.'],
  ['A Weekend in the Hills',40,'Travel','2026-12-19T06:00:00+05:30','Araku Valley · Depart Hyderabad','A weekend away with mountain air and fellow explorers.'],
  ['Design After Hours',60,'Community','2026-12-15T18:30:00+05:30','The Assembly · Hyderabad','Meet local creatives over short talks, fresh ideas, and conversations.'],
  ['Acoustic Sunday',80,'Music','2026-12-20T17:00:00+05:30','Open House · Hyderabad','Unplugged sets and an easy Sunday afternoon.'],
  ['The Art of Sourdough',16,'Workshop','2026-12-13T09:00:00+05:30','Flour Studio · Hyderabad','A hands-on introduction to slow fermentation and your first loaf.'],
] as const;
export const sampleEvents: BookingEvent[] = samples.map((e, i) => ({ id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, organiser_id: null, name: e[0], capacity: e[1], category: e[2], starts_at: e[3], venue: e[4], description: e[5], featured: i === 0, available: e[1], active_holds: 0, confirmed_bookings: 0, server_now: '2026-12-04T09:00:00Z' }));
export const eventDate = (value: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(value));
export const eventTime = (value: string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(value));
