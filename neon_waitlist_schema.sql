-- ==============================================================================
-- PLEXO WAITLIST on Neon (PostgreSQL)
-- ==============================================================================
-- Run once in Neon: Console -> your project -> SQL Editor -> paste -> Run.
-- Same fields and rules as the old Supabase table. The website never touches the
-- database directly: it goes through /api/join-waitlist on Vercel, which holds the
-- connection string (DATABASE_URL) as a secret. The queue number lives only here.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.waitlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2 AND char_length(full_name) <= 80),
    email TEXT NOT NULL UNIQUE CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    phone TEXT NOT NULL CHECK (char_length(trim(phone)) >= 10 AND char_length(trim(phone)) <= 16),
    -- 13+ so older sign-ups copied from Supabase still fit; new sign-ups are held to 18+ by the website.
    age INTEGER NOT NULL CHECK (age >= 13 AND age <= 120),
    occupation TEXT NOT NULL CHECK (occupation IN ('Student', 'Working Individual', 'Other')),
    waitlist_number BIGSERIAL,
    ip_hash TEXT DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_waitlist_created_at ON public.waitlist (created_at DESC);

-- Handy totals for the Neon console.
CREATE OR REPLACE VIEW public.waitlist_stats AS
SELECT
    COUNT(*) AS total_signups,
    COUNT(*) FILTER (WHERE occupation = 'Student') AS student_count,
    COUNT(*) FILTER (WHERE occupation = 'Working Individual') AS working_count,
    COUNT(*) FILTER (WHERE occupation = 'Other') AS other_count
FROM public.waitlist;
