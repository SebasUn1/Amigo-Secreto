import { useEffect, useState } from 'react'
import { addWish, getMyPick, getPickStatus, listWishes, removeWish, reserveWish, setAbsent, setPick, usingSupabase } from './db.js'

const NAME_KEY = 'amigo-secreto-name'
const norm = (s) => s.trim().toLowerCase()

// Participantes del grupo: editar esta lista para agregar o quitar personas
const PARTICIPANTS = ['Lorena', 'Sebastian', 'Adrian', 'Joaquin', 'Orellana', 'Jesus']

export default function App() {
  const [me, setMe] = useState(() => localStorage.getItem(NAME_KEY) || '')
  const [wishes, setWishes] = useState([])
  const [error, setError] = useState('')

  const refresh = async () => {
    try {
      setWishes(await listWishes())
      setError('')
    } catch (e) {
      setError('No se pudo conectar con la base de datos: ' + e.message)
    }
  }

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 15000) // refresco simple cada 15 s
    return () => clearInterval(t)
  }, [])

  const people = PARTICIPANTS

  const login = (name) => {
    localStorage.setItem(NAME_KEY, name)
    setMe(name)
  }
  const logout = () => {
    localStorage.removeItem(NAME_KEY)
    setMe('')
  }

  if (!me) return <Login onLogin={login} />

  const mine = wishes.filter((w) => norm(w.owner) === norm(me))
  const others = people.filter((p) => norm(p) !== norm(me))

  const act = (fn) => async (...args) => {
    try {
      await fn(...args)
      await refresh()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <main>
      <header>
        <h1>🎁 Amigo Secreto</h1>
        <div>
          Hola, <b>{me}</b> <button className="link" onClick={logout}>cambiar</button>
        </div>
      </header>

      {!usingSupabase && (
        <p className="warn">
          ⚠️ Modo local: aún no hay base de datos configurada, tus amigos no verán lo que escribas. Mira el README.
        </p>
      )}
      {error && <p className="warn">{error}</p>}

      <SecretFriend me={me} />

      <section>
        <h2>Mi lista de deseos</h2>
        <WishForm onAdd={act((w) => addWish({ owner: me, ...w }))} />
        <ul>
          {mine.length === 0 && <li className="empty">Aún no agregaste nada.</li>}
          {mine.map((w) => (
            <li key={w.id}>
              <WishText w={w} />
              <button className="danger" onClick={act(() => removeWish(w.id))}>Borrar</button>
            </li>
          ))}
        </ul>
        <p className="hint">Tú no ves quién reservó tus regalos, para no arruinar la sorpresa 🤫</p>
      </section>

      <section>
        <h2>Listas de mis amigos</h2>
                {others.map((p) => (
          <div className="card" key={p}>
            <h3>{p}</h3>
            <ul>
              {!wishes.some((w) => norm(w.owner) === norm(p)) && <li className="empty">Aún no agregó nada.</li>}
              {wishes.filter((w) => norm(w.owner) === norm(p)).map((w) => {
                const reservedByMe = w.reserved_by && norm(w.reserved_by) === norm(me)
                return (
                  <li key={w.id} className={w.reserved_by ? 'reserved' : ''}>
                    <WishText w={w} />
                    {!w.reserved_by && <button onClick={act(() => reserveWish(w.id, me))}>Yo lo regalo</button>}
                    {reservedByMe && <button onClick={act(() => reserveWish(w.id, null))}>Cancelar reserva</button>}
                    {w.reserved_by && !reservedByMe && <span className="tag">Reservado por {w.reserved_by}</span>}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </section>
    </main>
  )
}

function SecretFriend({ me }) {
  const [mine, setMine] = useState(null)
  const [status, setStatus] = useState({ absent: [], registered: [], chosen: [] })
  const [choice, setChoice] = useState('')
  const [msg, setMsg] = useState('')

  const load = async () => {
    try {
      setMine(await getMyPick(me))
      setStatus(await getPickStatus())
      setMsg('')
    } catch (e) {
      setMsg('Amigo secreto: ' + e.message + ' (¿ejecutaste supabase/picks.sql?)')
    }
  }
  useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [me])

  const run = (fn) => async () => {
    try { await fn(); await load() } catch (e) { setMsg(e.message) }
  }

  const absent = status.absent
  const active = PARTICIPANTS.filter((p) => !absent.includes(p))
  const pending = active.filter((p) => !status.registered.includes(p))
  const unchosen = active.filter((p) => !status.chosen.includes(p))
  const myPickAbsent = mine && absent.includes(mine)
  const options = PARTICIPANTS.filter((p) => p !== me && !absent.includes(p))

  return (
    <section>
      <h2>🤫 Mi amigo secreto</h2>
      {msg && <p className="warn">{msg}</p>}

      {mine && !myPickAbsent && (
        <p>Tu amigo secreto es: <b>{mine}</b> <span className="hint">(solo tú lo ves)</span></p>
      )}
      {!mine && pending.length === 1 && pending[0] === me && unchosen.filter((p) => p !== me).length === 1 && (
        <p className="warn">
          🔎 Todos los demás ya registraron. Por descarte, a quien nadie eligió es{' '}
          <b>{unchosen.find((p) => p !== me)}</b>: seguramente es tu amigo secreto. Guárdalo abajo para confirmarlo.
        </p>
      )}
      {myPickAbsent && (
        <p className="warn">
          ⚠️ <b>{mine}</b> ya no participa. Elige otro amigo secreto
          {unchosen.length > 0 && <>: nadie eligió todavía a <b>{unchosen.filter((p) => p !== me).join(', ') || '—'}</b></>}.
        </p>
      )}

      <form onSubmit={(e) => { e.preventDefault(); if (choice) run(() => setPick(me, choice))().then(() => setChoice('')) }}>
        <select value={choice} onChange={(e) => setChoice(e.target.value)}>
          <option value="">{mine ? 'Cambiar mi amigo secreto…' : '¿A quién le regalas?'}</option>
          {options.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <button type="submit" disabled={!choice}>Guardar</button>
      </form>
      <p className="hint">En la página nadie ve a quién le regalas, solo tú.</p>

      <details>
        <summary>Estado del sorteo</summary>
        <p>Faltan por registrar: <b>{pending.length ? pending.join(', ') : 'nadie 🎉'}</b></p>
        <p>
          Nadie ha elegido todavía a: <b>{unchosen.length ? unchosen.join(', ') : 'nadie, todos tienen quien les regale ✅'}</b>
        </p>
        <p className="hint">
          Cuando todos hayan registrado, si alguien aparece aquí es porque su regalador ya no participa:
          quien tenía al amigo ausente debe elegirlo a él.
        </p>
        <p>¿Alguien ya no participa?</p>
        <div className="names small">
          {PARTICIPANTS.filter((p) => p !== me).map((p) => (
            <label key={p}>
              <input type="checkbox" checked={absent.includes(p)} onChange={(e) => run(() => setAbsent(p, e.target.checked))()} /> {p}
            </label>
          ))}
        </div>
      </details>
    </section>
  )
}

function WishText({ w }) {
  return (
    <div className="wish">
      <b>{w.title}</b>
      {w.note && <small>{w.note}</small>}
      {w.url && (
        <a href={w.url} target="_blank" rel="noreferrer noopener">Ver enlace ↗</a>
      )}
    </div>
  )
}

function WishForm({ onAdd }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!title.trim()) return
    let link = url.trim()
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link
    await onAdd({ title: title.trim(), url: link || null, note: note.trim() || null })
    setTitle(''); setUrl(''); setNote('')
  }

  return (
    <form onSubmit={submit}>
      <input placeholder="¿Qué quieres? (ej: Audífonos)" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <input placeholder="Enlace (opcional)" value={url} onChange={(e) => setUrl(e.target.value)} />
      <input placeholder="Nota: talla, color… (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <button type="submit">Agregar</button>
    </form>
  )
}

function Login({ onLogin }) {
  return (
    <main className="login">
      <h1>🎁 Amigo Secreto</h1>
      <p>¿Quién eres? Haz clic en tu nombre para ver y armar tu lista de deseos.</p>
      <div className="names">
        {PARTICIPANTS.map((n) => (
          <button key={n} onClick={() => onLogin(n)}>{n}</button>
        ))}
      </div>
    </main>
  )
}
