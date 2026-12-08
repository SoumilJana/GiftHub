# Database backups

Supabase's free plan keeps no backups you can restore. `.github/workflows/backup.yml` makes one every Sunday
(03:00 India time): roles, schema and all data, including sign-ins (`auth.users`). It is encrypted with
your passphrase and kept as a GitHub Actions artifact for 90 days, so there are about 13 copies at a time.

The repo is public, so the file is downloadable by anyone signed in to GitHub. It is useless without the passphrase.

## Setup (once)

1. **Connection string.** In Supabase, open the project → **Connect** → **Session pooler** (GitHub's machines
   can't use the direct IPv6 address). Copy the URI and put your database password in place of `[YOUR-PASSWORD]`.
   Forgot it? Project Settings → Database → Reset database password (the app doesn't use it).
2. **Passphrase.** Make a long one and save it in your password manager. **Without it, every backup is lost.**
3. **Add both as repository secrets** (GitHub → Settings → Secrets and variables → Actions → New repository secret):
   - `SUPABASE_DB_URL`: the connection string
   - `BACKUP_PASSPHRASE`: the passphrase

   Or from this folder (each one asks for the value; nothing lands in your shell history):

   ```powershell
   gh secret set SUPABASE_DB_URL
   gh secret set BACKUP_PASSPHRASE
   ```
4. **First run:** GitHub → Actions → Database backup → Run workflow. It should finish green in about a minute.

If a run fails, GitHub emails you.

## Restore

1. Download the artifact (Actions → a Database backup run → Artifacts) and unzip it.
2. Decrypt and unpack (Git Bash):

   ```bash
   gpg --decrypt gifthub-db-YYYY-MM-DD.tar.gz.gpg | tar -xzf -
   ```
3. Load into a new Supabase project (or any Postgres 15+), using its session pooler URI:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file dump/roles.sql --file dump/schema.sql \
     --command 'SET session_replication_role = replica' \
     --file dump/data.sql --dbname "$NEW_DB_URL"
   ```
4. Point the app at it (the Supabase URL and publishable key it builds with), then
   redo the Auth settings (Site URL, redirect URLs, Google sign-in, Turnstile, email templates); these live outside the database.

Supabase's own guide: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
