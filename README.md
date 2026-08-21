# My Tutoring Classroom

A real-time, online tutoring classroom web application built for a serverless architecture, optimized for Vercel and Supabase.

## Architecture

This application relies on a **Serverless Frontend** communicating directly with **Supabase PostgreSQL** and **Supabase Realtime**.

There is **no custom Socket.IO server**, enabling it to be seamlessly deployed to Vercel's free tier.

- **Frontend:** React, TypeScript, Tailwind CSS, Zustand, React Router
- **Backend:** Supabase (Database, Auth, Realtime, RPC, RLS)
- **Deployment:** Ready for Vercel

## Setup Instructions

### 1. Supabase Project Setup
1. Create a new project in [Supabase](https://supabase.com).
2. Go to **Authentication > Providers** and **Enable Anonymous Sign-In**. This is critical for the temporary student identities.
3. Go to the **SQL Editor** in the Supabase dashboard.
4. Copy the entire contents of the `supabase/schema.sql` file provided in this repository and run it. This will create all tables, insert the initial classes (`grade-9` and `grade-11`), setup secure RPC functions, and configure Row Level Security (RLS).

### 2. Environment Variables
1. Rename `.env.example` to `.env`.
2. Find your **Project URL** and **anon public key** in the Supabase Dashboard under Settings > API.
3. Paste them into `.env`:
```
VITE_SUPABASE_URL=your_project_url
VITE_SUPABASE_ANON_KEY=your_anon_key
```

### 3. Local Development
```bash
npm install
npm run dev
```

### 4. Vercel Deployment
1. Push this repository to GitHub.
2. Import the repository in Vercel.
3. Ensure the Build Command is `npm run build` and Output Directory is `dist` (default for Vite).
4. Add the `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as Environment Variables in the Vercel dashboard.
5. Deploy!

## Usage

- **Grade 9 Secret Key (Default):** `secret-g9`
- **Grade 11 Secret Key (Default):** `secret-g11`
- These keys are defined in the SQL schema inserts. You can modify them directly in the `classes` table in the Supabase dashboard.
# kgabs-tutor
