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

// ---------- Amigo secreto (privado: solo vía funciones RPC, nunca se lista quién regala a quién) ----------
const LS_PICKS = 'amigo-secreto-picks-local'
const LS_ABSENT = 'amigo-secreto-absent-local'
const readJson = (k, d) => JSON.parse(localStorage.getItem(k) || JSON.stringify(d))

export async function setPick(giver, receiver) {
  if (!usingSupabase) return localStorage.setItem(LS_PICKS, JSON.stringify({ ...readJson(LS_PICKS, {}), [giver]: receiver }))
  const { error } = await supabase.rpc('set_pick', { p_giver: giver, p_receiver: receiver })
  if (error) throw error
}

export async function getMyPick(giver) {
  if (!usingSupabase) return readJson(LS_PICKS, {})[giver] || null
  const { data, error } = await supabase.rpc('get_my_pick', { p_giver: giver })
  if (error) throw error
  return data
}

export async function setAbsent(name, absent) {
  if (!usingSupabase) {
    const set = new Set(readJson(LS_ABSENT, []))
    absent ? set.add(name) : set.delete(name)
    return localStorage.setItem(LS_ABSENT, JSON.stringify([...set]))
  }
  const { error } = await supabase.rpc('set_absent', { p_name: name, p_absent: absent })
  if (error) throw error
}

export async function getPickStatus() {
  if (!usingSupabase) {
    const picks = readJson(LS_PICKS, {})
    const absent = readJson(LS_ABSENT, []).sort()
    const active = Object.entries(picks).filter(([g]) => !absent.includes(g))
    return {
      absent,
      registered: active.map(([g]) => g).sort(),
      chosen: [...new Set(active.map(([, r]) => r))].sort(),
    }
  }
  const { data, error } = await supabase.rpc('pick_status')
  if (error) throw error
  return data
}
