-- Promote a registered customer to administrator.
-- 1. Create the account at /register or /admin/login after signup.
-- 2. Replace the email below and run this in the Supabase SQL editor.

select private.promote_to_admin('admin@melomaxventures.com');
