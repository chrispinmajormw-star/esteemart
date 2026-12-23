# Database tests

These tests check the database rules as real signed-in users, so row-level security applies: who can see and change what, progression, marking, certificates, payments, refunds, rate limits and the error log.

**Never run them against the live Supabase project.** They create and delete test data. Run them against a local copy:

1. Install PostgreSQL 16 or later, plus Python with `psycopg2`.
2. Create a database. Add small `auth` and `storage` schemas that stand in for Supabase's:
   - `auth.users`;
   - `auth.uid()`, which reads the `request.uid` setting;
   - the `anon` and `authenticated` roles;
   - `storage.objects` and `storage.buckets`.
3. Run every file in `supabase/` in the order given in `docs/DEPLOYMENT.md` §3.
4. Grant table rights the way Supabase does:
   ```sql
   grant all on all tables in schema public to anon, authenticated;
   grant all on all sequences in schema public to anon, authenticated;
   ```
5. Set `DSN` at the top of `lms_db_test.py`, then run, in order:

   ```
   python lms_db_test.py     # Phase 1: courses, progression, quizzes, assignments, permissions (72 checks)
   python lms_db_test2.py    # Phase 2: live classes, notifications, discussions, dashboard (45)
   python lms_db_test.py     # resets the course for the next file
   python lms_db_test3.py    # Phase 3: certificates, coupons, cohorts, bundles, payments, refunds, audit (50)
   python lms_db_test4.py    # Phase 4: security regression, rate limits, error log, System health (65)
   ```

The results of the last full run are in `docs/TEST-RESULTS.md`.
