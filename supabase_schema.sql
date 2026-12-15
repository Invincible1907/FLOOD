-- ============================================================================
-- FloodRelief Live — Emergency Rescue & Aid
-- Supabase PostgreSQL Schema & Realtime Configuration
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Victim SOS Requests Table
CREATE TABLE IF NOT EXISTS public.sos_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  people_count INTEGER NOT NULL DEFAULT 1 CHECK (people_count >= 1),
  needs TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  message TEXT DEFAULT '',
  severity TEXT NOT NULL DEFAULT 'Urgent' CHECK (severity IN ('Critical', 'Urgent', 'Resolved')),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Rescued'))
);

-- Upgrade installations created before SOS messages were added.
ALTER TABLE public.sos_requests
  ADD COLUMN IF NOT EXISTS message TEXT DEFAULT '';

-- 2. Donations & Relief Pledges Table
CREATE TABLE IF NOT EXISTS public.donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  donor_name TEXT NOT NULL,
  donor_type TEXT NOT NULL CHECK (donor_type IN ('Direct to Families', 'Pledge to Verified NGO')),
  target_ngo TEXT DEFAULT '',
  item_type TEXT NOT NULL CHECK (item_type IN ('Food Packets', 'Drinking Water', 'Clothes', 'Medicines', 'Temporary Shelter Spaces')),
  quantity TEXT NOT NULL,
  location TEXT NOT NULL,
  phone TEXT NOT NULL
);

-- 3. NGO / Volunteer / Coordinator Authentication Table
CREATE TABLE IF NOT EXISTS public.users_auth (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  mobile_no TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  org_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('NGO', 'Volunteer', 'Field Coordinator', 'Authority')),
  forgot_password_count INTEGER NOT NULL DEFAULT 0,
  face_verified BOOLEAN NOT NULL DEFAULT FALSE
);

-- Enable Row-Level Security (RLS)
ALTER TABLE public.sos_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users_auth ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read sos_requests" ON public.sos_requests;
CREATE POLICY "Public read sos_requests" ON public.sos_requests FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert sos_requests" ON public.sos_requests;
CREATE POLICY "Public insert sos_requests" ON public.sos_requests FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public update sos_requests" ON public.sos_requests;
CREATE POLICY "Public update sos_requests" ON public.sos_requests FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public read donations" ON public.donations;
CREATE POLICY "Public read donations" ON public.donations FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert donations" ON public.donations;
CREATE POLICY "Public insert donations" ON public.donations FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read users_auth" ON public.users_auth;
CREATE POLICY "Public read users_auth" ON public.users_auth FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public insert users_auth" ON public.users_auth;
CREATE POLICY "Public insert users_auth" ON public.users_auth FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Public update users_auth" ON public.users_auth;
CREATE POLICY "Public update users_auth" ON public.users_auth FOR UPDATE USING (true);

-- Enable Supabase Realtime for Cross-Browser Live Sync
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'sos_requests'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.sos_requests;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'donations'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.donations;
    END IF;
  END IF;
END;
$$;
