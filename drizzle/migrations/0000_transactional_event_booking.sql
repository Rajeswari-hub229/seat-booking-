CREATE TABLE public.events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organiser_id uuid, name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120), capacity integer NOT NULL CHECK(capacity BETWEEN 1 AND 100000), category text NOT NULL DEFAULT 'Workshop' CHECK(category IN ('Music','Workshop','Travel','Community')), starts_at timestamptz NOT NULL, venue text NOT NULL CHECK(length(venue) BETWEEN 1 AND 160), description text NOT NULL DEFAULT '' CHECK(length(description)<=2000), featured boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_signed_in_read ON public.events FOR SELECT TO authenticated USING(true);
CREATE TABLE public.holds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.events(id), user_id uuid NOT NULL, seats integer NOT NULL CHECK(seats>0), status text NOT NULL DEFAULT 'held' CHECK(status IN ('held','confirmed','cancelled')), expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.holds TO authenticated;
GRANT ALL ON public.holds TO service_role;
ALTER TABLE public.holds ENABLE ROW LEVEL SECURITY;
CREATE POLICY holds_owner_read ON public.holds FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE INDEX holds_inventory ON public.holds(event_id,status,expires_at);
CREATE INDEX holds_owner ON public.holds(user_id);
CREATE TABLE public.bookings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), hold_id uuid NOT NULL UNIQUE REFERENCES public.holds(id), event_id uuid NOT NULL REFERENCES public.events(id), user_id uuid NOT NULL, seats integer NOT NULL CHECK(seats>0), status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled')), idempotency_key text NOT NULL CHECK(length(idempotency_key) BETWEEN 1 AND 128), result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,idempotency_key)
);
GRANT SELECT ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY bookings_owner_read ON public.bookings FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE INDEX bookings_inventory ON public.bookings(event_id,status);
CREATE INDEX bookings_owner ON public.bookings(user_id);
CREATE OR REPLACE FUNCTION public.list_events() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE output jsonb; t timestamptz := clock_timestamp();
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to browse events'; END IF;
 SELECT coalesce(jsonb_agg(row_data ORDER BY (row_data->>'starts_at')), '[]'::jsonb) INTO output FROM (
 SELECT to_jsonb(e) || jsonb_build_object('active_holds',coalesce(h.n,0),'confirmed_bookings',coalesce(b.n,0),'available',e.capacity-coalesce(h.n,0)-coalesce(b.n,0),'server_now',t) AS row_data
 FROM public.events e LEFT JOIN LATERAL (SELECT sum(seats)::integer n FROM public.holds WHERE event_id=e.id AND status='held' AND expires_at>t) h ON true LEFT JOIN LATERAL (SELECT sum(seats)::integer n FROM public.bookings WHERE event_id=e.id AND status='confirmed') b ON true
 ) rows;
 RETURN output;
END $$;
CREATE OR REPLACE FUNCTION public.create_event(p_name text,p_capacity integer,p_category text,p_starts_at timestamptz,p_venue text,p_description text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.events;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to create an event'; END IF;
 IF p_starts_at<=clock_timestamp() THEN RAISE EXCEPTION 'Choose a future event date'; END IF;
 INSERT INTO public.events(organiser_id,name,capacity,category,starts_at,venue,description) VALUES(auth.uid(),trim(p_name),p_capacity,p_category,p_starts_at,trim(p_venue),p_description) RETURNING * INTO e;
 RETURN to_jsonb(e);
END $$;
CREATE OR REPLACE FUNCTION public.place_hold(p_event_id uuid,p_seats integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.events; h public.holds; used integer; t timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to reserve seats'; END IF;
 IF p_seats IS NULL OR p_seats<1 THEN RAISE EXCEPTION 'Choose at least one seat'; END IF;
 SELECT * INTO e FROM public.events WHERE id=p_event_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 t:=clock_timestamp();
 IF e.starts_at<=t THEN RAISE EXCEPTION 'This event has already started'; END IF;
 SELECT coalesce((SELECT sum(seats) FROM public.holds WHERE event_id=e.id AND status='held' AND expires_at>t),0)+coalesce((SELECT sum(seats) FROM public.bookings WHERE event_id=e.id AND status='confirmed'),0) INTO used;
 IF p_seats>e.capacity-used THEN RAISE EXCEPTION 'Not enough seats available'; END IF;
 INSERT INTO public.holds(event_id,user_id,seats,expires_at) VALUES(e.id,auth.uid(),p_seats,t+interval '2 minutes') RETURNING * INTO h;
 RETURN to_jsonb(h)||jsonb_build_object('server_now',t);
END $$;
CREATE OR REPLACE FUNCTION public.confirm_hold(p_hold_id uuid,p_idempotency_key text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE h public.holds; b public.bookings; eid uuid; bid uuid; stored jsonb; t timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to confirm seats'; END IF;
 IF p_idempotency_key IS NULL OR length(p_idempotency_key) NOT BETWEEN 1 AND 128 THEN RAISE EXCEPTION 'A valid idempotency key is required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||p_idempotency_key,0));
 SELECT * INTO b FROM public.bookings WHERE user_id=auth.uid() AND idempotency_key=p_idempotency_key;
 IF FOUND THEN
  IF b.hold_id<>p_hold_id THEN RAISE EXCEPTION 'Idempotency key already used for another hold'; END IF;
  RETURN b.result;
 END IF;
 SELECT event_id INTO eid FROM public.holds WHERE id=p_hold_id AND user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Hold not found or not yours'; END IF;
 PERFORM 1 FROM public.events WHERE id=eid FOR UPDATE;
 SELECT * INTO h FROM public.holds WHERE id=p_hold_id AND user_id=auth.uid() FOR UPDATE;
 SELECT * INTO b FROM public.bookings WHERE hold_id=h.id;
 IF FOUND THEN RETURN b.result; END IF;
 t:=clock_timestamp();
 IF h.status<>'held' THEN RAISE EXCEPTION 'This hold is no longer active'; END IF;
 IF h.expires_at<=t THEN RAISE EXCEPTION 'Your hold has expired'; END IF;
 bid:=gen_random_uuid();
 stored:=jsonb_build_object('id',bid,'hold_id',h.id,'event_id',h.event_id,'user_id',auth.uid(),'seats',h.seats,'status','confirmed','created_at',t);
 INSERT INTO public.bookings(id,hold_id,event_id,user_id,seats,idempotency_key,result,created_at) VALUES(bid,h.id,h.event_id,auth.uid(),h.seats,p_idempotency_key,stored,t);
 UPDATE public.holds SET status='confirmed' WHERE id=h.id;
 RETURN stored;
END $$;
CREATE OR REPLACE FUNCTION public.cancel_reservation(p_id uuid,p_kind text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE eid uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to cancel'; END IF;
 IF p_kind='hold' THEN
  SELECT event_id INTO eid FROM public.holds WHERE id=p_id AND user_id=auth.uid();
 ELSEIF p_kind='booking' THEN
  SELECT event_id INTO eid FROM public.bookings WHERE id=p_id AND user_id=auth.uid();
 ELSE RAISE EXCEPTION 'Unknown reservation type'; END IF;
 IF eid IS NULL THEN RAISE EXCEPTION 'Reservation not found or not yours'; END IF;
 PERFORM 1 FROM public.events WHERE id=eid FOR UPDATE;
 IF p_kind='hold' THEN
  IF EXISTS(SELECT 1 FROM public.holds WHERE id=p_id AND status='confirmed') THEN RAISE EXCEPTION 'Cancel the booking instead'; END IF;
  UPDATE public.holds SET status='cancelled' WHERE id=p_id AND user_id=auth.uid();
 ELSE
  UPDATE public.bookings SET status='cancelled' WHERE id=p_id AND user_id=auth.uid();
 END IF;
 RETURN jsonb_build_object('id',p_id,'status','cancelled');
END $$;
CREATE OR REPLACE FUNCTION public.my_reservations() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE output jsonb; t timestamptz:=clock_timestamp();
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to see your bookings'; END IF;
 SELECT jsonb_build_object('server_now',t,'holds',coalesce((SELECT jsonb_agg(to_jsonb(h)||jsonb_build_object('event_name',e.name,'category',e.category,'venue',e.venue,'starts_at',e.starts_at,'status',CASE WHEN h.status='held' AND h.expires_at<=t THEN 'expired' ELSE h.status END) ORDER BY h.created_at DESC) FROM public.holds h JOIN public.events e ON e.id=h.event_id WHERE h.user_id=auth.uid() AND h.status<>'confirmed'),'[]'::jsonb),'bookings',coalesce((SELECT jsonb_agg(to_jsonb(b)-'result'-'idempotency_key'||jsonb_build_object('event_name',e.name,'category',e.category,'venue',e.venue,'starts_at',e.starts_at) ORDER BY b.created_at DESC) FROM public.bookings b JOIN public.events e ON e.id=b.event_id WHERE b.user_id=auth.uid()),'[]'::jsonb)) INTO output;
 RETURN output;
END $$;
REVOKE ALL ON FUNCTION public.list_events(),public.create_event(text,integer,text,timestamptz,text,text),public.place_hold(uuid,integer),public.confirm_hold(uuid,text),public.cancel_reservation(uuid,text),public.my_reservations() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.list_events(),public.create_event(text,integer,text,timestamptz,text,text),public.place_hold(uuid,integer),public.confirm_hold(uuid,text),public.cancel_reservation(uuid,text),public.my_reservations() TO authenticated;
INSERT INTO public.events(name,capacity,category,starts_at,venue,description,featured) VALUES
 ('The Midnight Sessions',120,'Music','2026-12-18 19:00+05:30','The Courtyard · Hyderabad','An intimate evening of live indie music, good company, and new discoveries.',true),
 ('Clay, Coffee & Conversation',24,'Workshop','2026-12-12 10:00+05:30','Studio Form · Hyderabad','Get your hands into clay in a relaxed, beginner-friendly pottery workshop.',false),
 ('A Weekend in the Hills',40,'Travel','2026-12-19 06:00+05:30','Araku Valley · Depart Hyderabad','A weekend away with winding roads, mountain air, and a small group of fellow explorers.',false),
 ('Design After Hours',60,'Community','2026-12-15 18:30+05:30','The Assembly · Hyderabad','Meet local creatives over short talks, fresh ideas, and conversations.',false),
 ('Acoustic Sunday',80,'Music','2026-12-20 17:00+05:30','Open House · Hyderabad','Unplugged sets and an easy Sunday afternoon.',false),
 ('The Art of Sourdough',16,'Workshop','2026-12-13 09:00+05:30','Flour Studio · Hyderabad','A hands-on introduction to slow fermentation and your first loaf.',false);