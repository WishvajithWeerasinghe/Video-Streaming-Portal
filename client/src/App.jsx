import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { api } from './api.js';
import AuthPage from './AuthPage.jsx';
import AddTitle from './AddTitle.jsx';
import Playlist from './Playlist.jsx';
import reelhouseLogo from '../reelhouse.png';
import reelhouseWordmark from '../reelline.png';

const hue = (s) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
const youtubeVideoId = (value) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    let id;
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0];
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      id = url.pathname === '/watch'
        ? url.searchParams.get('v')
        : url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/)?.[1];
    }
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
};
const Poster = ({ t }) => (
  <div className="poster" style={{ background: `linear-gradient(160deg, hsl(${hue(t.name)} 55% 40%), hsl(${(hue(t.name) + 60) % 360} 45% 14%))` }}>
    {t.posterUrl && <img src={t.posterUrl} alt="" />}
    <span>{t.name}</span>
  </div>
);
const PLANS = [
  { id: 'free', price: 'Free', note: 'Selected titles, no card needed' },
  { id: 'basic', price: '$5 / month', note: 'Everything in Free, plus the Basic library' },
  { id: 'premium', price: '$9 / month', note: 'The full catalog, including new releases' },
];

function PosterRow({ items, reverse, open }) {
  if (!items.length) return null;
  let row = [...items];
  while (row.length < 10) row = [...row, ...items];
  const loop = [...row, ...row];
  return (
    <div className="marquee-row">
      <div className={'marquee-track' + (reverse ? ' reverse' : '')}>
        {loop.map((t, i) => (
          <button key={t._id + '-' + i} className="marquee-item" onClick={() => open(t._id)} tabIndex={i < row.length ? 0 : -1} aria-hidden={i >= row.length}>
            <Poster t={t} />
          </button>
        ))}
      </div>
    </div>
  );
}

function PlaylistPicker({ token, playlists, titleId, onSaved, go }) {
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  if (!token) return null;
  if (playlists.length === 0) return (
    <div className="playlist-picker-action">
      <span className="meta">No playlists yet.</span>
      <button className="link" type="button" onClick={() => go('playlists')}>Create a playlist</button>
    </div>
  );
  const playlist = playlists.find((item) => item._id === selected);
  const alreadyAdded = playlist?.titleIds.some((title) => (title._id || title) === titleId);
  const add = async () => {
    if (!selected) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await api(`/playlists/${selected}/titles`, { method: 'POST', body: { titleId }, token });
      onSaved(updated);
      setMessage('Added to playlist');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="playlist-picker-action">
      <label className="sr-only" htmlFor={`playlist-${titleId}`}>Add to playlist</label>
      <select id={`playlist-${titleId}`} value={selected} onChange={(event) => { setSelected(event.target.value); setMessage(''); }}>
        <option value="">Add to playlist…</option>
        {playlists.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
      </select>
      <button type="button" onClick={add} disabled={!selected || alreadyAdded || busy}>
        {busy ? 'Adding…' : alreadyAdded ? 'Already added' : 'Add'}
      </button>
      {message && <small role="status">{message}</small>}
      {error && <small className="error" role="alert">{error}</small>}
    </div>
  );
}

function Browse({ open, go, user, token, playlists, onPlaylistSaved }) {
  const [featured, setFeatured] = useState([]);
  const [q, setQ] = useState(''), [genre, setGenre] = useState(''), [sort, setSort] = useState('all'), [page, setPage] = useState(1);
  const [genres, setGenres] = useState([]), [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [retry, setRetry] = useState(0);
  useEffect(() => {
    document.body.classList.add('home-page');
    return () => document.body.classList.remove('home-page');
  }, []);
  useEffect(() => {
    api('/titles/meta/genres').then(setGenres).catch(() => {});
    api('/titles').then((r) => setFeatured(r.items)).catch(() => {});
  }, []);
  const toLibrary = () => document.getElementById('library')?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    const id = setTimeout(() => {
      const p = new URLSearchParams({ page });
      if (q) p.set('q', q);
      if (genre) p.set('genre', genre);
      if (sort !== 'all') p.set('sort', sort);
      api('/titles?' + p).then((result) => { if (active) setData(result); }).catch((e) => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(id); };
  }, [q, genre, sort, page, retry]);
  return (
    <>
      <section className="hero">
        <span className="badge">Your all-in-one streaming portal</span>
        <h1>
          Where Every Scroll Tells a Story. 
          <br />
          <span className="grad">Scroll. Watch. Repeat.</span>
        </h1>
        <p className="hero-sub">Browse by genre, search by title, actor or plot, and pick up where you left off on any device.</p>
        <div className="hero-cta">
          <button className="btn btn-lg" onClick={() => (user ? toLibrary() : go('auth'))}>{user ? 'Start watching' : 'Get started'}</button>
          <button className="btn-ghost" onClick={toLibrary}>Explore the library</button>
        </div>
        {featured.length > 0 && (
          <div className="marquee">
            <PosterRow items={featured} open={open} />
            <PosterRow items={[...featured].reverse()} reverse open={open} />
          </div>
        )}
      </section>
      <section id="library" className="finder">
        <input className="search" placeholder="Search by title, actor or plot" value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <div className="chips" role="tablist" aria-label="Sort titles">
          {[['all', 'All'], ['new', 'New'], ['trending', 'Trending']].map(([value, label]) => (
            <button key={value} role="tab" aria-selected={sort === value} className={sort === value ? 'chip on' : 'chip'}
              onClick={() => { setSort(value); setPage(1); }}>{label}</button>
          ))}
        </div>
        <div className="chips">
          {['', ...genres].map((g) => (
            <button key={g} className={g === genre ? 'chip on' : 'chip'} onClick={() => { setGenre(g); setPage(1); }}>{g || 'All'}</button>
          ))}
        </div>
      </section>
      {loading ? <p className="empty" role="status">Loading titles…</p> : error ? <div role="alert"><p className="error">Could not load titles: {error}</p><button className="btn" onClick={() => setRetry(retry + 1)}>Try again</button></div> : data.items.length === 0 ? <p className="empty">{q || genre ? 'No titles match. Try a different word or clear the genre filter.' : 'No titles yet. Add a title using an admin account or load the sample catalogue.'}</p> : (
        <div className="grid">
          {data.items.map((t) => (
            <article key={t._id} className="card">
              <button className="card-open" onClick={() => open(t._id)}>
                <Poster t={t} />
                <strong>{t.name}</strong>
                <small>{t.releaseYear} · {t.genres.join(', ')}{sort === 'trending' && ` · ${t.viewCount || 0} views`}{t.minPlan !== 'free' && <em className="tier">{t.minPlan}</em>}</small>
              </button>
              {user && <PlaylistPicker token={token} playlists={playlists} titleId={t._id} onSaved={onPlaylistSaved} go={go} />}
            </article>
          ))}
        </div>
      )}
      {!loading && !error && data.pages > 1 && (
        <div className="pager">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

function Player({ url, start, onProgress, onEnded }) {
  const ref = useRef();
  const videoId = youtubeVideoId(url);
  useEffect(() => {
    if (videoId) return;
    const v = ref.current; let hls;
    if (Hls.isSupported() && url.includes('.m3u8')) { hls = new Hls(); hls.loadSource(url); hls.attachMedia(v); } else v.src = url;
    v.onloadedmetadata = () => { if (start) v.currentTime = start; };
    const iv = setInterval(() => { if (!v.paused) onProgress(Math.floor(v.currentTime)); }, 10000);
    return () => { clearInterval(iv); if (v.currentTime > 0) onProgress(Math.floor(v.currentTime)); hls?.destroy(); };
  }, [url, videoId, start, onProgress]);
  if (videoId) {
    const params = new URLSearchParams({ autoplay: '1', controls: '1', rel: '0' });
    if (start > 0) params.set('start', String(Math.floor(start)));
    return <iframe title="YouTube video player" src={`https://www.youtube-nocookie.com/embed/${videoId}?${params}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />;
  }
  return <video ref={ref} controls autoPlay playsInline onEnded={onEnded} />;
}

function Detail({ id, token, isAdmin, go, queue, playlistName, playlists, onPlaylistSaved }) {
  const [t, setT] = useState(), [stream, setStream] = useState(), [err, setErr] = useState('');
  useEffect(() => { setStream(); setErr(''); api('/titles/' + id).then(setT).catch((e) => setErr(e.message)); }, [id]);
  useEffect(() => {
    if (!playlistName || !token) return;
    let active = true;
    api(`/titles/${id}/stream`, { token })
      .then((result) => { if (active) { setStream(result); setErr(''); } })
      .catch((e) => { if (active) setErr(e.message); });
    return () => { active = false; };
  }, [id, playlistName, token]);
  const play = async () => {
    if (!token) return go('auth');
    try { setStream(await api(`/titles/${id}/stream`, { token })); setErr(''); } catch (e) { setErr(e.message); }
  };
  const save = (s) => api(`/watch/${id}`, { method: 'PUT', body: { progressSeconds: s }, token }).catch(() => {});
  const queueIndex = queue?.indexOf(id) ?? -1;
  const moveInQueue = (offset) => {
    const nextId = queue[queueIndex + offset];
    if (nextId) go('title', nextId, { queue, playlistName });
  };
  const playNext = () => {
    if (queueIndex >= 0 && queueIndex < queue.length - 1) moveInQueue(1);
  };
  if (!t) return <p className="empty">{err || 'Loading…'}</p>;
  return (
    <div className="detail">
      {stream ? <Player url={stream.url} start={stream.resume} onProgress={save} onEnded={playNext} /> : <Poster t={t} />}
      <div>
        <h2>{t.name}</h2>
        {playlistName && <p className="meta">Playing from {playlistName} · {queueIndex + 1} of {queue.length}</p>}
        <p className="meta">{t.releaseYear} · {t.type === 'series' ? 'Series' : 'Movie'} · {t.genres.join(', ')}</p>
        <p>{t.description}</p>
        <p className="meta">Starring {t.cast.join(', ')}</p>
        <div className="detail-actions">
          {isAdmin && <button className="btn" onClick={() => go('edit-title', id)}>Edit tile</button>}
          {!stream && <button className="btn" onClick={play}>{token ? 'Play' : 'Log in to play'}</button>}
          {queueIndex >= 0 && <>
            <button className="btn" disabled={queueIndex === 0} onClick={() => moveInQueue(-1)}>Previous</button>
            <button className="btn" disabled={queueIndex === queue.length - 1} onClick={() => moveInQueue(1)}>Next</button>
          </>}
        </div>
        <PlaylistPicker token={token} playlists={playlists} titleId={id} onSaved={onPlaylistSaved} go={go} />
        {err && <p className="error">{err} {err.includes('plan') && <a href="#" onClick={(e) => { e.preventDefault(); go('plans'); }}>See plans</a>}</p>}
      </div>
    </div>
  );
}

function Plans({ token, go, notify }) {
  const [plan, setPlan] = useState('free');
  useEffect(() => { if (token) api('/subscription', { token }).then((d) => setPlan(d.plan)); }, [token]);
  const choose = async (p) => {
    if (!token) return go('auth');
    try {
      const d = p === 'free' ? await api('/subscription', { method: 'DELETE', token }) : await api('/subscription', { method: 'POST', body: { plan: p }, token });
      setPlan(d.plan); notify(p === 'free' ? 'Subscription cancelled' : `Subscribed to ${p}`);
    } catch (e) { notify(e.message); }
  };
  return (
    <>
      <h2>Choose a plan</h2>
      <div className="plans">
        {PLANS.map((p) => (
          <div key={p.id} className={'plan' + (p.id === plan ? ' current' : '')}>
            <h3>{p.id[0].toUpperCase() + p.id.slice(1)}</h3>
            <p className="price">{p.price}</p><p>{p.note}</p>
            <button className="btn" disabled={p.id === plan} onClick={() => choose(p.id)}>
              {p.id === plan ? 'Current plan' : p.id === 'free' ? 'Cancel subscription' : `Subscribe to ${p.id}`}
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

function History({ token, open, go, playlists, onPlaylistSaved }) {
  const [rows, setRows] = useState([]);
  useEffect(() => { token ? api('/watch', { token }).then(setRows) : go('auth'); }, [token]);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return (
    <>
      <h2>Continue watching</h2>
      {rows.length === 0 ? <p className="empty">Nothing here yet. Start a title and it will appear here.</p> : (
        <div className="grid">
          {rows.filter((r) => r.titleId).map((r) => (
            <article key={r._id} className="card">
              <button className="card-open" onClick={() => open(r.titleId._id)}>
                <Poster t={r.titleId} /><strong>{r.titleId.name}</strong><small>Stopped at {fmt(r.progressSeconds)}</small>
              </button>
              <PlaylistPicker token={token} playlists={playlists} titleId={r.titleId._id} onSaved={onPlaylistSaved} go={go} />
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.token || '');
  const [user, setUser] = useState(JSON.parse(localStorage.user || 'null'));
  const [view, setView] = useState({ name: 'browse' });
  const [toast, setToast] = useState('');
  const [playlists, setPlaylists] = useState([]);
  const go = (name, id, extra = {}) => setView({ name, id, ...extra });
  const notify = (m) => { setToast(m); setTimeout(() => setToast(''), 2500); };
  useEffect(() => {
    if (!token) { setPlaylists([]); return undefined; }
    let active = true;
    api('/playlists', { token })
      .then((result) => { if (active) setPlaylists(result); })
      .catch((e) => { if (active) notify(e.message); });
    return () => { active = false; };
  }, [token]);
  const updatePlaylist = (updated) => setPlaylists((current) => current.map((item) => item._id === updated._id ? updated : item));
  const onAuth = (d) => {
    setToken(d.token); setUser(d.user); localStorage.token = d.token; localStorage.user = JSON.stringify(d.user);
    go('browse'); notify('Logged in as ' + d.user.email);
  };
  const logout = () => { localStorage.clear(); setToken(''); setUser(null); go('browse'); notify('Logged out'); };
  return (
    <>
      <header>
        <button className="logo" onClick={() => go('browse')} aria-label="Reelhouse" title="Reelhouse">
          <img className="logo-icon" src={reelhouseLogo} alt="" />
          <img className="logo-wordmark" src={reelhouseWordmark} alt="" />
        </button>
        <nav>
          <button onClick={() => go('browse')}>Browse</button>
          <button onClick={() => go('history')}>Continue watching</button>
          <button onClick={() => go(token ? 'playlists' : 'auth')}>Playlists</button>
          <button onClick={() => go('plans')}>Plans</button>
          {user?.role === 'admin' && <button onClick={() => go('add-title')}>Add title</button>}
          {user ? <button onClick={logout}>Log out ({user.email})</button> : <button className="btn sm" onClick={() => go('auth')}>Log in</button>}
        </nav>
      </header>
      <main>
        {view.name === 'browse' && <Browse open={(id) => go('title', id)} go={go} user={user} token={token} playlists={playlists} onPlaylistSaved={updatePlaylist} />}
        {view.name === 'title' && <Detail key={view.id} id={view.id} token={token} isAdmin={user?.role === 'admin'} go={go} queue={view.queue} playlistName={view.playlistName} playlists={playlists} onPlaylistSaved={updatePlaylist} />}
        {view.name === 'plans' && <Plans token={token} go={go} notify={notify} />}
        {view.name === 'history' && <History token={token} go={go} open={(id) => go('title', id)} playlists={playlists} onPlaylistSaved={updatePlaylist} />}
        {view.name === 'playlists' && token && <Playlist token={token} notify={notify} onPlay={(playlist) => {
          const queue = playlist.titleIds.map((title) => title._id);
          go('title', queue[0], { queue, playlistName: playlist.name });
        }} onCreated={(created) => setPlaylists((current) => [created, ...current])} />}
        {view.name === 'add-title' && user?.role === 'admin' && <AddTitle token={token} onSaved={(t) => { go('title', t._id); notify('Title saved to the catalogue'); }} />}
        {view.name === 'edit-title' && user?.role === 'admin' && <AddTitle token={token} titleId={view.id} onCancel={() => go('title', view.id)} onSaved={(t) => { go('title', t._id); notify('Title updated'); }} />}
        {view.name === 'auth' && <AuthPage onAuth={onAuth} />}
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
