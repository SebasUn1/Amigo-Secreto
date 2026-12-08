# 🎁 Amigo Secreto – listas de deseo

React + Vite + Supabase (PostgreSQL gratis). Desplegado en Vercel.

## 1. Base de datos (Supabase)
1. Crear proyecto en https://supabase.com (plan Free).
2. SQL Editor → pegar `supabase/schema.sql` → Run.
3. Project Settings → API → copiar **Project URL** y **anon public key**.

## 2. Local
```bash
cp .env.example .env   # y rellenar los 2 valores
npm install
npm run dev
```
Sin `.env` la app funciona en "modo local" (datos solo en tu navegador).

## 3. Vercel
Import del repo → Framework Vite → en *Environment Variables* añadir `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` → Deploy.

> Seguridad: cualquiera con el link puede leer y editar. Es suficiente para un grupo de amigos; no compartas el link públicamente.
