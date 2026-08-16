-- Remove demo inventory without touching live tyres added from the admin dashboard.
delete from public.tyres where is_sample = true;
