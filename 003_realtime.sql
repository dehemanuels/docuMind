-- Lets the app see status changes (uploaded > processing > ready) live.
alter publication supabase_realtime add table public.documents;
