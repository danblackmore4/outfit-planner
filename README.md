# Outfit Planner

A web app for planning, creating and sharing outfits. Users dress a 3D body shaped like their own, plan outfits on a calendar, sort them into folders, and share them with buy links.

"Outfit Planner" is a working name until the app has a real one.

## Stack

| Part | Tool |
| --- | --- |
| Language | TypeScript |
| Web app | Next.js 16 (App Router) with React 19 |
| Styling | Tailwind CSS 4 |
| Database, sign-in, storage | Supabase |
| Checks | ESLint, TypeScript, GitHub Actions |

The full plan, with all 8 build phases, is in the project's build plan doc.

## Getting started

You need Node.js 22 and pnpm (`corepack enable` turns pnpm on).

```bash
pnpm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
pnpm dev                     # http://localhost:3000
```

The app runs without Supabase settings, but sign-in and the wardrobe need them.

### Setting up Supabase (one-time)

1. Create a free project at [supabase.com](https://supabase.com). Pick the London region.
2. Go to Project Settings > API Keys and copy the project URL and the **publishable** key into `.env.local`.
3. Never put the secret key in `.env.local` or in any `NEXT_PUBLIC_` variable. Anything starting with `NEXT_PUBLIC_` is sent to the browser.
4. Create the tables: open SQL Editor > New query, paste in each file from `supabase/migrations/` (oldest first) and press Run.
5. Authentication > URL Configuration: set **Site URL** to your live address (or `http://localhost:3000` for now) and add `http://localhost:3000/auth/callback` and `https://<your-vercel-address>/auth/callback` to **Redirect URLs**.
6. While building, you can turn off Authentication > Sign In / Providers > Email > **Confirm email** so new accounts work straight away. Turn it back on before real users arrive.

### Google sign-in (optional)

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project, then APIs & Services > Credentials > Create credentials > OAuth client ID > Web application.
2. Under Authorised redirect URIs, add the callback URL that Supabase shows in Authentication > Sign In / Providers > Google.
3. Paste the client ID and secret into that Supabase page and turn Google on.

Until then the "Continue with Google" button shows an error; email sign-in works without it.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs the app locally and reloads it when you change files. |
| `pnpm lint` | Checks the code for common mistakes. |
| `pnpm typecheck` | Checks that the TypeScript types line up. |
| `pnpm test` | Runs the unit tests (Vitest). |
| `pnpm build` | Builds the production version. |

GitHub Actions runs lint, typecheck, test and build on every push and pull request.

## Project layout

```
src/
  app/                 Pages. Each folder is a URL: app/explore/page.tsx is /explore.
    (account)/         Sign-in, sign-up and welcome pages, and their server actions.
                       Brackets group folders without adding to the URL.
    wardrobe/          The wardrobe: list, add (/wardrobe/new) and edit (/wardrobe/[id]).
    api/products/      Reads shop pages and fetches product pictures for the add flow.
    layout.tsx         The shell around every page (nav bar, fonts).
    globals.css        Tailwind and the colour palette.
  components/          Reusable UI pieces.
  lib/account/         Account rules (age, usernames) and who is signed in.
  lib/cutout/          Background-removal maths.
  lib/products/        Product page reader and safe fetching.
  lib/supabase/        Supabase clients and the database's TypeScript types.
  proxy.ts             Runs before each request and keeps the user's session fresh.
supabase/migrations/   The database: tables, privacy rules and storage.
public/models/         The mannequin and the background-removal model.
```

## TypeScript primer

TypeScript is JavaScript with types. The types are checked before the code runs and then removed, so the browser only ever sees plain JavaScript. If you know Java or C#, most of it will feel familiar. The main differences:

- **Types describe shapes, not classes.** Any object with the right fields fits a type, so you rarely need classes.

  ```ts
  type Item = { id: string; name: string; price?: number }; // ? means optional
  const shirt: Item = { id: "1", name: "Linen shirt" };      // fine without price
  ```

- **Type inference.** `const count = 3` is already a `number`. Write types on function inputs and on exported things, and let TypeScript work out the rest.
- **Union types replace many enums.** `type Category = "top" | "bottom" | "shoes";` only allows those three strings.
- **null and undefined are checked.** With `strict` mode (on here), TypeScript makes you handle a missing value before you use it. The `!` in `process.env.X!` tells it "trust me, this exists", so use it sparingly.
- **`async`/`await`** works like C#'s. A function marked `async` returns a `Promise`.
- **Imports.** `@/` means `src/`, so `@/components/site-nav` is `src/components/site-nav.tsx`.

### React and Next.js in one minute

- A **component** is a function that returns UI written in JSX (HTML-like syntax inside TypeScript). Its inputs are called **props**. See `src/components/placeholder-page.tsx`.
- Components are **Server Components** by default. They run on the server and can read the database directly. Add `"use client"` at the top of a file when it needs the browser: clicks, state, drag and drop, or the 3D canvas.
- A **page** is the default export of `page.tsx` inside a folder under `src/app`.
