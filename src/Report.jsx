import { useState, useEffect } from 'react'

const API = 'http://127.0.0.1:5000/api'

const emptyFilters = { map_id: '', on_date: '', date_from: '', date_to: '', agent_id: '' }

function Report() {
    const [maps, setMaps] = useState([])
    const [agents, setAgents] = useState([])
    const [filters, setFilters] = useState(emptyFilters)
    const [report, setReport] = useState(null)
    const [error, setError] = useState('')
    const [timeMode, setTimeMode] = useState('none')

    function runReport(chosen) {
        const params = new URLSearchParams()
        Object.entries(chosen).forEach(([key, value]) => {
            if (value !== '') params.append(key, value)
        })
        fetch(`${API}/report?${params}`)
            .then((res) => {
                if (!res.ok) throw new Error('Could not load the report.')
                return res.json()
            })
            .then((data) => {
                setReport(data)
                setError('')
            })
            .catch((err) => setError(err.message))
    }

    // The drop-down options come from the database
    useEffect(() => {
        fetch(`${API}/maps`).then((r) => r.json()).then(setMaps)
        fetch(`${API}/agents`).then((r) => r.json()).then(setAgents)
        runReport(emptyFilters)
    }, [])

    function setFilter(name, value) {
        setFilters({ ...filters, [name]: value })
    }

    function changeTimeMode(mode) {
        setTimeMode(mode)
        setFilters({ ...filters, on_date: '', date_from: '', date_to: '' })
    }

    function handleSubmit(e) {
        e.preventDefault()
        runReport(filters)
    }

    function clearFilters() {
        setTimeMode('none')
        setFilters(emptyFilters)
        runReport(emptyFilters)
    }

    function agentsIn(match) {
        const names = match.players.map((p) => {
            const agent = agents.find((a) => a.id === p.agent_id)
            return agent ? agent.name : '?'
        })
        return [...new Set(names)].join(', ')
    }

    return (
        <div>
            <h2>Report</h2>
            <form onSubmit={handleSubmit}>
                <div className="row">
                    <label>
                        Map
                        <select value={filters.map_id} onChange={(e) => setFilter('map_id', e.target.value)}>
                            <option value="">All maps</option>
                            {maps.map((m) => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Time filter
                        <select value={timeMode} onChange={(e) => changeTimeMode(e.target.value)}>
                            <option value="none">No time filter</option>
                            <option value="date">Exact date</option>
                            <option value="range">Date range</option>
                        </select>
                    </label>
                    {timeMode === 'date' && (
                        <label>
                            Played on
                            <input
                                type="date"
                                value={filters.on_date}
                                onChange={(e) => setFilter('on_date', e.target.value)}
                            />
                        </label>
                    )}
                    {timeMode === 'range' && (
                        <>
                            <label>
                                From date
                                <input
                                    type="date"
                                    value={filters.date_from}
                                    onChange={(e) => setFilter('date_from', e.target.value)}
                                />
                            </label>
                            <label>
                                To date
                                <input
                                    type="date"
                                    value={filters.date_to}
                                    onChange={(e) => setFilter('date_to', e.target.value)}
                                />
                            </label>
                        </>
                    )}
                    <label>
                        Contains agent
                        <select value={filters.agent_id} onChange={(e) => setFilter('agent_id', e.target.value)}>
                            <option value="">Any agent</option>
                            {agents.map((a) => (
                                <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                        </select>
                    </label>
                </div>
                <div className="row">
                    <button type="submit">Run report</button>
                    <button type="button" onClick={clearFilters}>Clear filters</button>
                </div>
            </form>

            {error && <p className="error">{error}</p>}

            {report && (
                <div>
                    <div className="stats">
                        <div>Matches: <strong>{report.stats.matches}</strong></div>
                        <div>
                            Most played agent:{' '}
                            <strong>
                                {report.stats.top_agent
                                    ? `${report.stats.top_agent} (${report.stats.top_agent_plays} times)`
                                    : '-'}
                            </strong>
                        </div>
                        <div>Highest kills: <strong>{report.stats.highest_kills ?? '-'}</strong></div>
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Map</th>
                                <th>Score (A - B)</th>
                                <th>Winner</th>
                                <th>Agents</th>
                            </tr>
                        </thead>
                        <tbody>
                            {report.matches.map((m) => (
                                <tr key={m.id}>
                                    <td>{m.played_on}</td>
                                    <td>{m.map_name}</td>
                                    <td>{m.team_a_rounds} - {m.team_b_rounds}</td>
                                    <td>{m.winner}</td>
                                    <td>{agentsIn(m)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}

export default Report