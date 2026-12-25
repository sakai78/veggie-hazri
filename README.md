# Veggie Hazri

Attendance, Veggie Points and stream games for [Veggiebuoy](https://www.youtube.com/@veggiebuoy).

Live at https://veggie-hazri.vercel.app

## What is where

| File | What it does |
|---|---|
| `index.html`, `style.css`, `app.js` | The public page |
| `panel.js` | The streamer panel (`#streamer`) |
| `chat.js` | Reads YouTube live chat |
| `veggies.js` | The agents, rank names and crests |
| `game.js` | Headhunter aim game |
| `config.js` | Connects the site to the database |
| `demo.js` | Sample data, used only while `config.js` is empty |
| `supabase/schema.sql` | The whole database |

There is no build step. Push to `main` and Vercel updates the site. The old GitHub Pages address forwards to Vercel (see the top of `index.html`). Viewers' check-ins are tied to the web address, so if the address ever changes, they need `!unlink` in chat before checking in again.

## Rules for changing things (Claude, read this first)

1. Data lives in Supabase, never in this repo. Changing the site cannot touch attendance or points.
2. `schema.sql` must stay safe to run again. Add with `create table if not exists`, `alter table ... add column if not exists` and `create or replace function`. Never `drop table`, `truncate`, or `delete` without a backup from Settings > Download full backup.
3. If a function changes in `schema.sql`, make the same change in `demo.js`.
4. The look follows the channel: Valorant streams, loud Hinglish titles, red field, original veggie agents. Do not add Riot's logos, agent art or sounds.
5. Never commit a `service_role` or secret key. The publishable key in `config.js` is safe to be public.

## First setup

1. Create a free Supabase project and run `supabase/schema.sql` in its SQL editor.
2. In Authentication > Users, add yourself with an email and password. Then run, with your email:
   `insert into admins select id from auth.users where email = 'you@example.com';`
3. Put the project URL and publishable key in `config.js`.
4. Import this repo at vercel.com/new. No build settings are needed.
5. Open the site, go to Streamer panel, sign in, and add a YouTube API key in Settings if you want chat attendance.

## Chat commands

`!present` or `!hazri` marks attendance. `1` to `6` or `!vote 1` votes. `!redeem 1` buys item 1 in the Sabzi Mandi, cheapest first. `!agent mirchi` changes agent (veggie, soya, mirchi, laung, baingan, gobi). `!unlink` lets a viewer check in from a new device.

## Free limits to know

- Supabase pauses free projects after a week without activity. `.github/workflows/keep-awake.yml` calls the database every three days. GitHub turns off scheduled jobs in a public repo after 60 days without a commit, so press "Enable" if GitHub emails you.
- The free plan has no automatic backups. Download one from Settings now and then.
- The site stores only a viewer's handle and YouTube channel ID. If someone asks to be removed, use Settings > Fix a viewer > Delete.
