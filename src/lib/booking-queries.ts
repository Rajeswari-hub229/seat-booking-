import { queryOptions } from '@tanstack/react-query';
import { listEvents, myReservations } from './booking.functions';
export const eventsOptions = (userId: string) => queryOptions({ queryKey: ['events', userId], queryFn: () => listEvents(), staleTime: 0, refetchInterval: 5000 });
export const reservationsOptions = (userId: string) => queryOptions({ queryKey: ['reservations', userId], queryFn: () => myReservations(), staleTime: 0, refetchInterval: 5000 });
