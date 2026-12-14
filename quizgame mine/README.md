# Quiz Game

## Run locally

Install Node.js 22.13 or newer, then run:

```powershell
node server.mjs
```

Open [http://127.0.0.1:4173/admin/](http://127.0.0.1:4173/admin/) for setup. The game and admin pages should be opened through this server so the SQLite API is available.

The server stores questionnaire settings, player portraits, and separate test/live game sessions in `database/quizgame.sqlite3`. Configuration changes are also recorded in the database's revision history. The server creates the `database` directory on first startup; it is ignored by Git. Stop the server before copying the database file to make a manual backup.

Use **Start test game** to create an isolated practice session or **Start real show** to create a fresh live session. Each game receives its own saved session ID and progress snapshot.

If settings are currently saved by a `file://` copy of the game, open its admin page and choose **Export settings** before switching to the local server. Then open the server's admin page, set an admin password, and choose **Import backup**. Browser storage is isolated between `file://` and `http://`, so this one-time import carries existing settings, questions, and portraits into SQLite.
