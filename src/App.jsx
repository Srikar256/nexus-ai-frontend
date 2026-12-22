import { useEffect, useRef, useState } from 'react'

const API_BASE = 'https://nexus-ai-api-app5.onrender.com'
const SAVED_KEY = 'nexus_saved_games'
const HISTORY_KEY = 'nexus_recent_searches'
const STATUS_OPTIONS = ['Want to Play', 'Playing', 'Completed']

const SAMPLE_QUERIES = [
  'survival horror in a rural village',
  'open world horse riding',
  'co-op zombie shooter',
  'crime heist in a big city',
]

function getMatchTier(score) {
  const pct = score * 100
  if (pct >= 70) {
    return { label: 'Strong Match', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)' }
  }
  if (pct >= 60) {
    return { label: 'Good Match', color: '#34d399', bg: 'rgba(52, 211, 153, 0.12)' }
  }
  return { label: 'Fair Match', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.12)' }
}

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function App() {
  const [query, setQuery] = useState('')
  const [minRating, setMinRating] = useState('0')
  const [minYear, setMinYear] = useState('0')
  const [sortBy, setSortBy] = useState('match')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [slowLoad, setSlowLoad] = useState(false)
  const [error, setError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)
  const [similarLabel, setSimilarLabel] = useState('')

  const [selectedGame, setSelectedGame] = useState(null)
  const [savedGames, setSavedGames] = useState(() => loadFromStorage(SAVED_KEY, []))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [recentSearches, setRecentSearches] = useState(() => loadFromStorage(HISTORY_KEY, []))

  const inputRef = useRef(null)
  const slowTimerRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedGames))
    } catch {
      // Ignore storage quota errors
    }
  }, [savedGames])

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(recentSearches))
    } catch {
      // Ignore storage quota errors
    }
  }, [recentSearches])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault()
        inputRef.current?.focus()
      } else if (e.key === 'Escape') {
        setSelectedGame(null)
        setDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const updateUrlParams = (q, rating, year, sort) => {
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (rating !== '0') params.set('min_rating', rating)
    if (year !== '0') params.set('min_year', year)
    if (sort !== 'match') params.set('sort_by', sort)
    const qs = params.toString()
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    window.history.replaceState({}, '', nextUrl)
  }

  const pushHistory = (term) => {
    const clean = term.trim()
    if (!clean) return
    setRecentSearches((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())
      return [clean, ...filtered].slice(0, 6)
    })
  }

  const runSearch = async (
    searchTerm,
    rating = minRating,
    year = minYear,
    sort = sortBy,
    options = {},
  ) => {
    const { excludeTitle = '', displayLabel = '', syncUrl = true } = options
    if (!searchTerm.trim()) return

    setLoading(true)
    setSlowLoad(false)
    setError('')
    setHasSearched(true)
    setSimilarLabel(displayLabel)
    setSelectedGame(null)

    if (slowTimerRef.current) clearTimeout(slowTimerRef.current)
    slowTimerRef.current = setTimeout(() => {
      setSlowLoad(true)
    }, 3000)

    if (syncUrl && !excludeTitle) {
      updateUrlParams(searchTerm, rating, year, sort)
      pushHistory(searchTerm)
    }

    try {
      const params = new URLSearchParams({
        q: searchTerm.trim(),
        min_rating: rating,
        min_year: year,
        sort_by: sort,
      })
      if (excludeTitle) {
        params.set('exclude_title', excludeTitle)
      }

      const response = await fetch(`${API_BASE}/search?${params.toString()}`)
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`)
      }

      const data = await response.json()
      setResults(Array.isArray(data.top_matches) ? data.top_matches : [])
    } catch (err) {
      console.error('Error connecting to backend:', err)
      setResults([])
      setError('Search failed. The server may be waking up—please try again in a moment.')
    } finally {
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current)
      setSlowLoad(false)
      setLoading(false)
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const initialQ = params.get('q') || ''
    const initialRating = params.get('min_rating') || '0'
    const initialYear = params.get('min_year') || '0'
    const initialSort = params.get('sort_by') || 'match'

    if (initialQ) {
      setQuery(initialQ)
      setMinRating(initialRating)
      setMinYear(initialYear)
      setSortBy(initialSort)
      runSearch(initialQ, initialRating, initialYear, initialSort, { syncUrl: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    runSearch(query)
  }

  const handleFilterChange = (nextRating, nextYear, nextSort) => {
    setMinRating(nextRating)
    setMinYear(nextYear)
    setSortBy(nextSort)
    if (query.trim()) {
      runSearch(query, nextRating, nextYear, nextSort)
    }
  }

  const handleMoreLikeThis = (game) => {
    const seedQuery = `${game.title}. ${game.genre}. ${game.description}`
    setQuery(`Similar to ${game.title}`)
    setSelectedGame(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    runSearch(seedQuery, minRating, minYear, sortBy, {
      excludeTitle: game.title,
      displayLabel: game.title,
      syncUrl: false,
    })
  }

  const isSaved = (title) => savedGames.some((g) => g.title === title)

  const toggleSaveGame = (game) => {
    setSavedGames((prev) => {
      if (prev.some((g) => g.title === game.title)) {
        return prev.filter((g) => g.title !== game.title)
      }
      return [{ ...game, status: 'Want to Play' }, ...prev]
    })
  }

  const updateGameStatus = (title, status) => {
    setSavedGames((prev) => prev.map((g) => (g.title === title ? { ...g, status } : g)))
  }

  const selectStyle = {
    padding: '10px 14px',
    fontSize: '0.9rem',
    borderRadius: '8px',
    border: '1px solid #334155',
    backgroundColor: '#1e293b',
    color: '#e2e8f0',
    outline: 'none',
    cursor: 'pointer',
  }

  return (
    <div style={{ padding: '40px 20px 80px', maxWidth: '920px', margin: '0 auto', position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          style={{
            padding: '9px 16px',
            borderRadius: '999px',
            border: '1px solid #334155',
            backgroundColor: 'rgba(30, 41, 59, 0.85)',
            color: '#f8fafc',
            cursor: 'pointer',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          Saved Games ({savedGames.length})
        </button>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '36px' }}>
        <h1 style={{ color: '#f8fafc', fontSize: '3rem', marginBottom: '10px', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>
          Nexus <span style={{ color: '#38bdf8' }}>AI</span>
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1.15rem', margin: 0 }}>
          Semantic Game Discovery Engine
        </p>
      </div>

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '15px', marginBottom: '18px' }}>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by mechanics, lore, or vibe (press / to focus)..."
          style={{
            flex: 1,
            padding: '18px 25px',
            fontSize: '16px',
            borderRadius: '12px',
            border: '1px solid #334155',
            backgroundColor: '#1e293b',
            color: 'white',
            outline: 'none',
            transition: 'all 0.3s ease',
          }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: '0 32px',
            fontSize: '15px',
            cursor: loading ? 'not-allowed' : 'pointer',
            backgroundColor: '#38bdf8',
            color: '#0f172a',
            border: 'none',
            borderRadius: '12px',
            fontWeight: 'bold',
            textTransform: 'uppercase',
            letterSpacing: '1px',
            boxShadow: '0 4px 15px rgba(56, 189, 248, 0.3)',
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? 'Scanning...' : 'Search'}
        </button>
      </form>

      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '18px' }}>
        <label style={{ color: '#94a3b8', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          Min Rating
          <select
            value={minRating}
            onChange={(e) => handleFilterChange(e.target.value, minYear, sortBy)}
            style={selectStyle}
          >
            <option value="0">Any</option>
            <option value="6">6.0+</option>
            <option value="7">7.0+</option>
            <option value="8">8.0+</option>
            <option value="9">9.0+</option>
          </select>
        </label>

        <label style={{ color: '#94a3b8', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          Released
          <select
            value={minYear}
            onChange={(e) => handleFilterChange(minRating, e.target.value, sortBy)}
            style={selectStyle}
          >
            <option value="0">Any Year</option>
            <option value="2000">2000+</option>
            <option value="2010">2010+</option>
            <option value="2015">2015+</option>
            <option value="2020">2020+</option>
          </select>
        </label>

        <label style={{ color: '#94a3b8', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          Sort By
          <select
            value={sortBy}
            onChange={(e) => handleFilterChange(minRating, minYear, e.target.value)}
            style={selectStyle}
          >
            <option value="match">Best Match</option>
            <option value="rating">Highest Rated</option>
            <option value="year">Newest</option>
          </select>
        </label>
      </div>

      {!hasSearched && (
        <div style={{ marginBottom: '28px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: recentSearches.length ? '14px' : 0 }}>
            {SAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample)
                  runSearch(sample)
                }}
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.7)',
                  color: '#cbd5e1',
                  border: '1px solid #334155',
                  borderRadius: '20px',
                  padding: '8px 14px',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                {sample}
              </button>
            ))}
          </div>

          {recentSearches.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ color: '#64748b', fontSize: '0.8rem' }}>Recent:</span>
              {recentSearches.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setQuery(item)
                    runSearch(item)
                  }}
                  style={{
                    backgroundColor: 'transparent',
                    color: '#94a3b8',
                    border: '1px dashed #334155',
                    borderRadius: '16px',
                    padding: '4px 12px',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {similarLabel && !loading && (
        <div style={{ marginBottom: '18px', color: '#94a3b8', fontSize: '0.95rem' }}>
          Showing games similar to <strong style={{ color: '#f8fafc' }}>{similarLabel}</strong>
        </div>
      )}

      {slowLoad && (
        <div style={{
          marginBottom: '20px',
          padding: '12px 18px',
          borderRadius: '10px',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          backgroundColor: 'rgba(56, 189, 248, 0.08)',
          color: '#7dd3fc',
          fontSize: '0.9rem',
        }}>
          Waking up backend server (first load after idle can take ~50s)...
        </div>
      )}

      {error && (
        <div style={{
          marginBottom: '25px',
          padding: '16px 20px',
          borderRadius: '12px',
          border: '1px solid rgba(248, 113, 113, 0.4)',
          backgroundColor: 'rgba(127, 29, 29, 0.25)',
          color: '#fca5a5',
          fontSize: '0.95rem',
        }}>
          {error}
        </div>
      )}

      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="skeleton-card"
              style={{
                height: '165px',
                borderRadius: '16px',
                border: '1px solid #334155',
              }}
            />
          ))}
        </div>
      )}

      {hasSearched && !loading && !error && results.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '40px 20px',
          borderRadius: '16px',
          border: '1px solid #334155',
          backgroundColor: 'rgba(30, 41, 59, 0.4)',
          color: '#94a3b8',
        }}>
          No games matched your current filters. Try lowering the minimum rating or selecting Any Year.
        </div>
      )}

      {!loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {results.map((result, index) => {
            const tier = getMatchTier(result.similarity_score)
            const saved = isSaved(result.title)

            return (
              <div
                key={`${result.title}-${index}`}
                style={{
                  border: '1px solid #334155',
                  padding: '20px',
                  borderRadius: '16px',
                  backgroundColor: 'rgba(30, 41, 59, 0.7)',
                  backdropFilter: 'blur(10px)',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                  display: 'flex',
                  gap: '20px',
                  alignItems: 'stretch',
                  flexWrap: 'wrap',
                }}
              >
                {result.image_url ? (
                  <img
                    src={result.image_url}
                    alt={result.title}
                    onClick={() => setSelectedGame(result)}
                    style={{
                      width: '180px',
                      height: '140px',
                      objectFit: 'cover',
                      borderRadius: '12px',
                      border: '1px solid #334155',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    onClick={() => setSelectedGame(result)}
                    style={{
                      width: '180px',
                      height: '140px',
                      borderRadius: '12px',
                      border: '1px solid #334155',
                      backgroundColor: '#0f172a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#475569',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    No Cover
                  </div>
                )}

                <div style={{ flex: 1, minWidth: '240px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
                    <h2
                      onClick={() => setSelectedGame(result)}
                      style={{ margin: 0, color: '#f8fafc', fontSize: '1.45rem', cursor: 'pointer' }}
                    >
                      {result.title}
                    </h2>
                    <span style={{
                      backgroundColor: tier.bg,
                      color: tier.color,
                      border: `1px solid ${tier.color}`,
                      padding: '4px 12px',
                      borderRadius: '20px',
                      fontSize: '0.82rem',
                      fontWeight: 'bold',
                      whiteSpace: 'nowrap',
                    }}>
                      {tier.label} · {(result.similarity_score * 100).toFixed(1)}%
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                    <span style={{ backgroundColor: '#0f172a', padding: '5px 10px', borderRadius: '6px', fontSize: '0.82rem', color: '#94a3b8', border: '1px solid #334155' }}>
                      {result.year}
                    </span>
                    <span style={{ backgroundColor: '#0f172a', padding: '5px 10px', borderRadius: '6px', fontSize: '0.82rem', color: '#94a3b8', border: '1px solid #334155' }}>
                      {result.genre}
                    </span>
                    <span style={{ backgroundColor: 'rgba(250, 204, 21, 0.1)', padding: '5px 10px', borderRadius: '6px', fontSize: '0.82rem', color: '#facc15', border: '1px solid rgba(250, 204, 21, 0.3)', fontWeight: 'bold' }}>
                      ★ {result.rating}/10
                    </span>
                    {result.metacritic && (
                      <span style={{ backgroundColor: 'rgba(52, 211, 153, 0.1)', padding: '5px 10px', borderRadius: '6px', fontSize: '0.82rem', color: '#34d399', border: '1px solid rgba(52, 211, 153, 0.3)', fontWeight: 'bold' }}>
                        Meta {result.metacritic}
                      </span>
                    )}
                  </div>

                  <p style={{ margin: '0 0 16px', color: '#cbd5e1', lineHeight: '1.6', fontSize: '0.96rem' }}>
                    {result.description}
                  </p>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedGame(result)}
                      style={{
                        padding: '7px 13px',
                        borderRadius: '8px',
                        border: '1px solid #475569',
                        backgroundColor: 'rgba(15, 23, 42, 0.7)',
                        color: '#e2e8f0',
                        fontSize: '0.83rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoreLikeThis(result)}
                      style={{
                        padding: '7px 13px',
                        borderRadius: '8px',
                        border: '1px solid #38bdf8',
                        backgroundColor: 'rgba(56, 189, 248, 0.1)',
                        color: '#38bdf8',
                        fontSize: '0.83rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      More like this
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSaveGame(result)}
                      style={{
                        padding: '7px 13px',
                        borderRadius: '8px',
                        border: saved ? '1px solid #34d399' : '1px solid #475569',
                        backgroundColor: saved ? 'rgba(52, 211, 153, 0.12)' : 'transparent',
                        color: saved ? '#34d399' : '#cbd5e1',
                        fontSize: '0.83rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {saved ? 'Saved' : 'Save to Backlog'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div style={{ textAlign: 'center', marginTop: '48px', color: '#64748b', fontSize: '0.8rem' }}>
        Game artwork and metadata powered by{' '}
        <a
          href="https://rawg.io/"
          target="_blank"
          rel="noreferrer"
          style={{ color: '#38bdf8', textDecoration: 'none' }}
        >
          RAWG
        </a>
      </div>

      {selectedGame && (
        <div
          onClick={() => setSelectedGame(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.78)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '720px',
              maxHeight: '90vh',
              overflowY: 'auto',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '18px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.55)',
            }}
          >
            {selectedGame.image_url && (
              <img
                src={selectedGame.image_url}
                alt={selectedGame.title}
                style={{ width: '100%', height: '240px', objectFit: 'cover', display: 'block' }}
              />
            )}

            <div style={{ padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
                <h2 style={{ margin: 0, color: '#f8fafc', fontSize: '1.8rem' }}>
                  {selectedGame.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedGame(null)}
                  style={{
                    background: 'transparent',
                    border: '1px solid #334155',
                    color: '#cbd5e1',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
                <span style={{ backgroundColor: '#1e293b', padding: '5px 10px', borderRadius: '6px', fontSize: '0.85rem', color: '#cbd5e1' }}>
                  {selectedGame.released || selectedGame.year}
                </span>
                <span style={{ backgroundColor: '#1e293b', padding: '5px 10px', borderRadius: '6px', fontSize: '0.85rem', color: '#cbd5e1' }}>
                  {selectedGame.genre}
                </span>
                <span style={{ backgroundColor: 'rgba(250, 204, 21, 0.12)', padding: '5px 10px', borderRadius: '6px', fontSize: '0.85rem', color: '#facc15', fontWeight: 600 }}>
                  IMDb ★ {selectedGame.rating}/10
                </span>
                {selectedGame.metacritic && (
                  <span style={{ backgroundColor: 'rgba(52, 211, 153, 0.12)', padding: '5px 10px', borderRadius: '6px', fontSize: '0.85rem', color: '#34d399', fontWeight: 600 }}>
                    Metacritic {selectedGame.metacritic}
                  </span>
                )}
                {selectedGame.esrb_rating && (
                  <span style={{ backgroundColor: '#1e293b', padding: '5px 10px', borderRadius: '6px', fontSize: '0.85rem', color: '#cbd5e1' }}>
                    {selectedGame.esrb_rating}
                  </span>
                )}
                {selectedGame.playtime && (
                  <span style={{ backgroundColor: '#1e293b', padding: '5px 10px', borderRadius: '6px', fontSize: '0.85rem', color: '#cbd5e1' }}>
                    ~{selectedGame.playtime} hrs
                  </span>
                )}
              </div>

              <p style={{ color: '#cbd5e1', lineHeight: '1.7', fontSize: '1rem', marginBottom: '18px' }}>
                {selectedGame.description}
              </p>

              {selectedGame.platforms?.length > 0 && (
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginBottom: '6px' }}>Platforms</div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {selectedGame.platforms.map((platform) => (
                      <span
                        key={platform}
                        style={{
                          backgroundColor: '#1e293b',
                          border: '1px solid #334155',
                          color: '#e2e8f0',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '0.8rem',
                        }}
                      >
                        {platform}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selectedGame.screenshots?.length > 0 && (
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginBottom: '8px' }}>Screenshots</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                    {selectedGame.screenshots.map((shot) => (
                      <img
                        key={shot}
                        src={shot}
                        alt={`${selectedGame.title} screenshot`}
                        style={{
                          width: '100%',
                          height: '95px',
                          objectFit: 'cover',
                          borderRadius: '8px',
                          border: '1px solid #334155',
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handleMoreLikeThis(selectedGame)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '8px',
                    border: '1px solid #38bdf8',
                    backgroundColor: 'rgba(56, 189, 248, 0.1)',
                    color: '#38bdf8',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  More like this
                </button>
                <button
                  type="button"
                  onClick={() => toggleSaveGame(selectedGame)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '8px',
                    border: isSaved(selectedGame.title) ? '1px solid #34d399' : '1px solid #475569',
                    backgroundColor: isSaved(selectedGame.title) ? 'rgba(52, 211, 153, 0.12)' : 'transparent',
                    color: isSaved(selectedGame.title) ? '#34d399' : '#cbd5e1',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isSaved(selectedGame.title) ? 'Saved' : 'Save to Backlog'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.65)',
            zIndex: 50,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '400px',
              backgroundColor: '#0f172a',
              borderLeft: '1px solid #334155',
              padding: '24px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, color: '#f8fafc', fontSize: '1.3rem' }}>
                Saved Games ({savedGames.length})
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                style={{
                  background: 'transparent',
                  border: '1px solid #334155',
                  color: '#cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>

            {savedGames.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '0.95rem' }}>
                No games saved yet. Click &ldquo;Save to Backlog&rdquo; on any search result to track it here.
              </p>
            ) : (
              savedGames.map((game) => (
                <div
                  key={game.title}
                  style={{
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    padding: '14px',
                    backgroundColor: '#1e293b',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                    <strong style={{ color: '#f8fafc', fontSize: '1rem' }}>{game.title}</strong>
                    <button
                      type="button"
                      onClick={() => toggleSaveGame(game)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#f87171',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                      }}
                    >
                      Remove
                    </button>
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginBottom: '10px' }}>
                    {game.year} · {game.genre} · ★ {game.rating}
                  </div>
                  <select
                    value={game.status || 'Want to Play'}
                    onChange={(e) => updateGameStatus(game.title, e.target.value)}
                    style={{ ...selectStyle, width: '100%', padding: '7px 10px', fontSize: '0.85rem' }}
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default App