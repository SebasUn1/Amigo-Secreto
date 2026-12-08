import { useEffect, useMemo, useState } from 'react'
import { addWish, listWishes, removeWish, reserveWish, usingSupabase } from './db.js'

const NAME_KEY = 'amigo-secreto-name'
const norm = (s) => s.trim().toLowerCase()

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

  const people = useMemo(() => {
    const map = new Map()
    wishes.forEach((w) => map.set(norm(w.owner), w.owner))
    return [...map.values()]
  }, [wishes])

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
        {others.length === 0 && <p className="empty">Todavía nadie más ha agregado deseos. ¡Comparte el link!</p>}
        {others.map((p) => (
          <div className="card" key={p}>
            <h3>{p}</h3>
            <ul>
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
  const [name, setName] = useState('')
  return (
    <main className="login">
      <h1>🎁 Amigo Secreto</h1>
      <p>Escribe tu nombre para ver y armar tu lista de deseos.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onLogin(name.trim()) }}>
        <input autoFocus placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit">Entrar</button>
      </form>
    </main>
  )
}
