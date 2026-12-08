import { createClient } from '@supabase/supabase-js'

// Usa solo la raíz (https://xxx.supabase.co) aunque peguen una ruta o un '/' de más
const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '')
let url = ''
try { url = rawUrl ? new URL(rawUrl).origin : '' } catch { url = '' }
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

export const usingSupabase = Boolean(url && key)
const supabase = usingSupabase ? createClient(url, key) : null

// ---- Modo local (sin Supabase): solo para probar, los datos quedan en ESTE navegador ----
const LS = 'amigo-secreto-wishes'
const readLocal = () => JSON.parse(localStorage.getItem(LS) || '[]')
const writeLocal = (rows) => localStorage.setItem(LS, JSON.stringify(rows))

export async function listWishes() {
  if (!usingSupabase) return readLocal()
  const { data, error } = await supabase.from('wishes').select('*').order('created_at')
  if (error) throw error
  return data
}

export async function addWish({ owner, title, url, note }) {
  if (!usingSupabase) {
    const rows = readLocal()
    rows.push({ id: crypto.randomUUID(), owner, title, url, note, reserved_by: null, created_at: new Date().toISOString() })
    return writeLocal(rows)
  }
  const { error } = await supabase.from('wishes').insert({ owner, title, url, note })
  if (error) throw error
}

export async function removeWish(id) {
  if (!usingSupabase) return writeLocal(readLocal().filter((w) => w.id !== id))
  const { error } = await supabase.from('wishes').delete().eq('id', id)
  if (error) throw error
}

export async function reserveWish(id, reserved_by) {
  if (!usingSupabase) {
    return writeLocal(readLocal().map((w) => (w.id === id ? { ...w, reserved_by } : w)))
  }
  const { error } = await supabase.from('wishes').update({ reserved_by }).eq('id', id)
  if (error) throw error
}
