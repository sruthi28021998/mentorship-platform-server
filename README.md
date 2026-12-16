# 1-on-1 Mentorship Platform - Server

Express + Socket.io backend for real-time mentor–student sessions.

- Live API: https://mentorship-platform-server-h7sb.onrender.com
- Health check: https://mentorship-platform-server-h7sb.onrender.com/health
- Client repo: https://github.com/sruthi28021998/mentorship-platform-client.git

## Features
- Supabase JWT auth with Mentor / Student roles
- Session REST APIs (create, join, start, end) with authorization checks
- Socket.io rooms for code sync, chat and WebRTC signaling
- Session timeout and cleanup

## Tech Stack
Node.js · Express · Socket.io · Supabase (Auth + PostgreSQL)

## Screenshots

Click any screenshot to open it in full size.

### Health check
[![Health](screenshots/health.png)](screenshots/health.png)

### Render deployment
[![Render](screenshots/render-live.png)](screenshots/render-live.png)

### Database tables
[![Tables](screenshots/supabase-tables.png)](screenshots/supabase-tables.png)

### Screenshot links
- [Health check](screenshots/health.png)
- [Render deployment](screenshots/render-live.png)
- [Database tables](screenshots/supabase-tables.png)

## Setup
1. Run `supabase/schema.sql` in the Supabase SQL editor
2. Create `.env` with PORT, CLIENT_URL, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
3. `npm install`
4. `npm run dev`

## Architecture
See [docs/architecture.md](docs/architecture.md)