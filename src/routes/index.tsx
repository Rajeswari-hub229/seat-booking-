import { createFileRoute } from "@tanstack/react-router";
import { EventBrowser } from "@/components/booking/event-browser";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/")({
  head: () => pageHead('Discover events', 'Discover intimate concerts, creative workshops and weekend adventures. Reserve your seats securely with Seatwise.'),
  component: Index,
});
function Index() {
  return <EventBrowser />;
}
