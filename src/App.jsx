import { useState } from 'react'

const API_BASE = 'https://nexus-ai-api-app5.onrender.com'

const SAMPLE_QUERIES = [
  'survival horror in a rural village',
  'open world horse riding',
  'co-op zombie shooter',
  'crime heist in a big city',
]

function App() {
  const [query, setQuery] = useState('')
  const [minRating, setMinRating] = useState('0')
  const [minYear, setMinYear] = useState('0')
  const [sortBy, setSortBy] = useState('match')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)

  const runSearch = async (searchTerm, rating = minRating, year = minYear, sort = sortBy) => {
    if (!searchTerm.trim()) return

    setLoading(true)
    setError('')
    setHasSearched(true)

    try {
      const params = new URLSearchParams({
        q: searchTerm.trim(),
        min_rating: rating,
        min_year: year,
        sort_by: sort,
      })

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
      setLoading(false)
    }
  }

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
    <div style={{ padding: '60px 20px', maxWidth: '850px', margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <h1 style={{ color: '#f8fafc', fontSize: '3rem', marginBottom: '10px', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>
          Nexus <span style={{ color: '#38bdf8' }}>AI</span>
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '1.2rem' }}>Semantic Game Discovery Engine</p>
      </div>

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '15px', marginBottom: '18px' }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by mechanics, lore, or vibe (e.g., survival horror in a rural village)..."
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
            padding: '0 35px',
            fontSize: '16px',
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

      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '22px' }}>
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
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '35px' }}>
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

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {results.map((result, index) => (
          <div key={`${result.title}-${index}`} style={{
            border: '1px solid #334155',
            padding: '25px',
            borderRadius: '16px',
            backgroundColor: 'rgba(30, 41, 59, 0.7)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '15px' }}>
              <h2 style={{ margin: 0, color: '#f8fafc', fontSize: '1.6rem' }}>{result.title}</h2>
              <span style={{ backgroundColor: 'rgba(56, 189, 248, 0.1)', color: '#38bdf8', border: '1px solid #38bdf8', padding: '6px 14px', borderRadius: '20px', fontSize: '0.9rem', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                Match: {(result.similarity_score * 100).toFixed(1)}%
              </span>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
              <span style={{ backgroundColor: '#0f172a', padding: '6px 12px', borderRadius: '6px', fontSize: '0.85rem', color: '#94a3b8', border: '1px solid #334155' }}>
                📅 {result.year}
              </span>
              <span style={{ backgroundColor: '#0f172a', padding: '6px 12px', borderRadius: '6px', fontSize: '0.85rem', color: '#94a3b8', border: '1px solid #334155' }}>
                🎮 {result.genre}
              </span>
              <span style={{ backgroundColor: 'rgba(250, 204, 21, 0.1)', padding: '6px 12px', borderRadius: '6px', fontSize: '0.85rem', color: '#facc15', border: '1px solid rgba(250, 204, 21, 0.3)', fontWeight: 'bold' }}>
                ⭐ {result.rating}/10
              </span>
            </div>

            <p style={{ margin: 0, color: '#cbd5e1', lineHeight: '1.7', fontSize: '1.05rem' }}>{result.description}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default App