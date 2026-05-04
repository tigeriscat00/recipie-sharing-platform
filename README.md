# Foodstagram

A social recipe sharing platform built with Next.js and Tailwind CSS.

## Features

- Public recipe feed (`/foodstagram`)
- Post recipes with photos and tutorial video links
- In-app camera recorder for creating tutorial clips
- Likes, comments, follow system, and profile stats
- Built-in music player from YouTube links
- **Meet up**: invite another user, accept, then join a browser video room (WebRTC demo)
- SEO + launch-ready metadata, robots, sitemap, and web manifest

## Getting Started

Install dependencies and run the development server:

```bash
cd recipie-sharing-platform
npm install
npm run dev
```

Keep that terminal **open** while you use the app. Then open:

- [http://127.0.0.1:3000/foodstagram](http://127.0.0.1:3000/foodstagram)  
- or [http://localhost:3000/foodstagram](http://localhost:3000/foodstagram)

If the browser says the site cannot be reached, the dev server is not running or you are not in the project folder (running `npm` from your home directory will not start Foodstagram).

**Troubleshooting:** Always use `http://localhost:3000` (or your deployed HTTPS URL).  
Do not open files from `android/` or `.next/` directly in Chrome — that can cause errors like `require is not defined`. The native shell uses `capacitor.config.ts` `server.url` to load your dev server; `webDir` is `public` only.

## Project Structure

- `src/app/page.tsx`: Redirects to `/foodstagram`
- `src/app/foodstagram/page.tsx`: Main social feed experience
- `src/app/layout.tsx`: App layout and metadata
- `src/app/manifest.ts`: PWA manifest
- `src/app/robots.ts`: Search engine crawl rules
- `src/app/sitemap.ts`: Sitemap for indexing
- `src/app/globals.css`: Global styles and Tailwind import
- `src/app/meetup/[roomId]/`: Video meetup room (after invite accepted)
- `src/lib/meetup-store.ts` + `src/app/api/meetup/*`: Invites and WebRTC signaling (JSON file)

## Launch Setup

Set your public production URL before deploy:

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

This value is used by metadata, canonical links, robots, and sitemap output.

## Next Steps

- Deploy to Vercel/Render/Netlify with a public domain
- Submit domain and sitemap to Google Search Console
- Add user authentication (Auth.js/Clerk/Supabase Auth)
- Replace JSON storage with production database
- Add cloud storage for uploaded media

## Scripts

- `npm run dev`: Start development server
- `npm run build`: Build for production
- `npm run start`: Start production server
- `npm run lint`: Run Biome checks
- `npm run mobile:sync`: Sync web + native Capacitor projects
- `npm run mobile:open:ios`: Open iOS project in Xcode
- `npm run mobile:open:android`: Open Android project in Android Studio

## Phase 2: Mobile Shell

Capacitor has been scaffolded for both iOS and Android.

- Config file: `capacitor.config.ts`
- Native projects: `ios/` and `android/`

Before syncing mobile shells, run a web build:

```bash
npm run build
npm run mobile:sync
```
