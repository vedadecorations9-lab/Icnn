# Veda orders
1. Create a Free project at https://supabase.com/dashboard and run orders.sql once in SQL Editor. Keep the public schema available to the Data API.
2. Set SUPABASE_URL to the project URL and SUPABASE_SECRET_KEY to the server secret (sb_secret_…) from Project Settings → API Keys in Vercel project environment variables. Never put keys in public files. Keep ADMIN_PASSWORD, SESSION_SECRET and existing GitHub content settings.
3. Merge these files into the existing repository root, preserving live content and uploads. Deploy on Vercel. Check the business name and +61 number in /admin before publishing. The supplied source defaults to Icon Decorations.
4. Submit a test planner enquiry. Compare the WhatsApp reference with /admin → Orders. Confirm and mark paid manually, reload and test both date filters. Dates use Brisbane time.
Only planner forms save records. Direct chat links bypass storage. If storage fails, the visitor may choose WhatsApp only. Check for duplicates after timeouts. Free projects can pause after a week of inactivity. Restore through Supabase if needed. Configure rate limiting on POST /api/orders before public promotion and keep periodic backups.
