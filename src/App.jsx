import { useState } from 'react'
import MatchManager from './MatchManager.jsx'
import Report from './Report.jsx'
import './App.css'

function App() {
  const [page, setPage] = useState('matches')

  return (
    <div className="app">
      <h1>Valorant Tracker</h1>
      <div className="row">
        <button onClick={() => setPage('matches')}>Matches</button>
        <button onClick={() => setPage('report')}>Report</button>
      </div>
      {page === 'matches' ? <MatchManager /> : <Report />}
    </div>
  )
}

export default App