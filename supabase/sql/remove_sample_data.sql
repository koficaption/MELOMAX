-- Remove demo inventory without touching live tyres added from the admin dashboard.
delete from public.mm_tyres where is_sample = true;
