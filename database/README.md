# Local, Vercel, and TiDB setup

## Deploy on Vercel with TiDB Cloud

This project serves its HTML, CSS, and JavaScript as static files. The admin API is PHP, so `vercel.json` configures the community-maintained `vercel-php` runtime for `api/admin-api.php`. Vercel lists PHP as a community runtime; it is not an official Vercel runtime.

### 1. Create the TiDB database

1. Create a TiDB Cloud Starter or Essential instance and wait for it to become available.
2. Open the instance's **SQL Editor** (or connect with a MySQL client) and run the contents of [`quizgame.sql`](quizgame.sql).
3. From the instance's **Connect** dialog, copy the public endpoint host, port, and the complete username shown there. TiDB's generated username includes an instance-specific prefix. Save the password securely.

TiDB Cloud Starter and Essential require TLS connections. The Vercel setup below points PHP at the Linux system CA bundle so PDO verifies TiDB's certificate.

### 2. Deploy this repository to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket, then import it as a Vercel project.
2. Keep the project root at the repository root. Choose **Other** if Vercel asks for a framework preset; this project has no frontend build step.
3. In **Project Settings → Environment Variables**, add these values for **Production**; use a separate development TiDB instance for Preview deployments so testing cannot change live game settings:

   | Name | Value |
   | --- | --- |
   | `TIDB_HOST` | Host from TiDB's Connect dialog, without `https://` |
   | `TIDB_PORT` | Port from TiDB's Connect dialog, usually `4000` |
   | `TIDB_DATABASE` | `quizgame` |
   | `TIDB_USERNAME` | Full TiDB username, including its instance prefix |
   | `TIDB_PASSWORD` | TiDB database password |
   | `TIDB_SSL_CA` | `/etc/ssl/certs/ca-certificates.crt` |

   Mark the password as sensitive in Vercel. Never put database credentials in frontend JavaScript or commit them to Git.

4. Deploy (or redeploy after setting the variables). Vercel applies environment variable changes to new deployments, not existing ones.
5. The project root (`https://<your-project>.vercel.app/`) opens the intro. Use `/game/index.html` for the database-backed game and `/admin/index.html` for admin settings.
6. Sign in with the initial account `admin` / `12345678`, then immediately change the password under **Admin password settings**.

### 3. Confirm the deployment

- Open `/api/admin-api.php?action=game-settings`. A JSON response with `"ok":true` confirms the PHP function can read TiDB settings.
- Sign in at `/admin/index.html`, save a small settings change, reload the page, and confirm the value persists.
- If the API returns a database connection error, check Vercel's function logs and confirm the host, port, full username, password, database name, and CA bundle path. Re-deploy after changing environment variables.

## Local XAMPP setup

1. Start **Apache** and **MySQL** in XAMPP.
2. In phpMyAdmin, import `quizgame.sql` (it creates and selects the `quizgame` database).
3. Open `http://localhost/quizgame/game/index.html`; use `/quizgame/admin/index.html` for admin settings.
4. Sign in with `admin` / `12345678` and change the initial password.

Without `TIDB_*` environment variables, the PHP API uses the XAMPP defaults: `127.0.0.1:3306`, database `quizgame`, user `root`, and a blank password. VS Code Live Server cannot execute the PHP API.

## References

- [Vercel PHP runtime configuration](https://vercel.com/docs/functions/configuring-functions/runtime)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)
- [TiDB Cloud Starter and Essential connection guide](https://docs.pingcap.com/tidbcloud/connect-to-tidb-cluster-serverless/)
- [TiDB Cloud TLS setup](https://docs.pingcap.com/tidbcloud/secure-connections-to-serverless-clusters/)
