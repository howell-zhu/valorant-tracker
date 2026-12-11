import { useState, useEffect } from 'react'

const API = 'http://127.0.0.1:5000/api'

const emptyPlayer = { player_name: '', agent_id: '', team: 'A', kills: 0, deaths: 0, assists: 0 }
const emptyForm = { played_on: '', map_id: '', team_a_rounds: 0, team_b_rounds: 0, players: [] }

function MatchManager() {
    const [maps, setMaps] = useState([])
    const [agents, setAgents] = useState([])
    const [matches, setMatches] = useState([])
    const [form, setForm] = useState(emptyForm)
    const [editingId, setEditingId] = useState(null)
    const [error, setError] = useState('')
    const [detailsId, setDetailsId] = useState(null)

    function loadMatches() {
        fetch(`${API}/matches`).then((r) => r.json()).then(setMatches)
    }

    // The drop-down options come from the database, not from hard-coded lists
    useEffect(() => {
        fetch(`${API}/maps`).then((r) => r.json()).then(setMaps)
        fetch(`${API}/agents`).then((r) => r.json()).then(setAgents)
        loadMatches()
    }, [])

    function setField(name, value) {
        setForm({ ...form, [name]: value })
    }

    function setPlayerField(index, name, value) {
        const players = form.players.map((p, i) => (i === index ? { ...p, [name]: value } : p))
        setForm({ ...form, players })
    }

    function addPlayer() {
        setForm({ ...form, players: [...form.players, { ...emptyPlayer }] })
    }

    function removePlayer(index) {
        setForm({ ...form, players: form.players.filter((_, i) => i !== index) })
    }

    function startEdit(match) {
        setEditingId(match.id)
        setForm({
            played_on: match.played_on,
            map_id: match.map_id,
            team_a_rounds: match.team_a_rounds,
            team_b_rounds: match.team_b_rounds,
            players: match.players,
        })
    }

    function reset() {
        setEditingId(null)
        setForm(emptyForm)
        setError('')
    }

    function saveMatch(e) {
        e.preventDefault()
        const url = editingId ? `${API}/matches/${editingId}` : `${API}/matches`
        const method = editingId ? 'PUT' : 'POST'
        fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        })
            .then((res) => {
                if (!res.ok) throw new Error('Could not save. Check all fields.')
                return res.json()
            })
            .then(() => {
                reset()
                loadMatches()
            })
            .catch((err) => setError(err.message))
    }

    function deleteMatch(id) {
        if (!window.confirm('Delete this match?')) return
        fetch(`${API}/matches/${id}`, { method: 'DELETE' }).then(() => {
            if (editingId === id) reset()
            loadMatches()
        })
    }

    function agentName(id) {
        const agent = agents.find((a) => a.id === id)
        return agent ? agent.name : '?'
    }

    const detailsMatch = matches.find((m) => m.id === detailsId)

    return (
        <div>
            <h2>{editingId ? `Edit match #${editingId}` : 'Log a match'}</h2>
            <form onSubmit={saveMatch}>
                <div className="row">
                    <label>
                        Date
                        <input
                            type="date"
                            required
                            value={form.played_on}
                            onChange={(e) => setField('played_on', e.target.value)}
                        />
                    </label>
                    <label>
                        Map
                        <select
                            required
                            value={form.map_id}
                            onChange={(e) => setField('map_id', e.target.value)}
                        >
                            <option value="">Choose map</option>
                            {maps.map((m) => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Team A rounds
                        <input
                            type="number"
                            min="0"
                            required
                            value={form.team_a_rounds}
                            onChange={(e) => setField('team_a_rounds', e.target.value)}
                        />
                    </label>
                    <label>
                        Team B rounds
                        <input
                            type="number"
                            min="0"
                            required
                            value={form.team_b_rounds}
                            onChange={(e) => setField('team_b_rounds', e.target.value)}
                        />
                    </label>
                </div>

                <h3>Players</h3>
                {form.players.length > 0 && (
                    <div className="player-row player-header">
                        <span>Player</span>
                        <span>Team</span>
                        <span>Agent</span>
                        <span>Kills</span>
                        <span>Deaths</span>
                        <span>Assists</span>
                        <span></span>
                    </div>
                )}
                {form.players.map((p, i) => (
                    <div className="player-row" key={i}>
                        <input
                            placeholder="Player name"
                            required
                            value={p.player_name}
                            onChange={(e) => setPlayerField(i, 'player_name', e.target.value)}
                        />
                        <select
                            value={p.team}
                            onChange={(e) => setPlayerField(i, 'team', e.target.value)}
                        >
                            <option value="A">Team A</option>
                            <option value="B">Team B</option>
                        </select>
                        <select
                            required
                            value={p.agent_id}
                            onChange={(e) => setPlayerField(i, 'agent_id', e.target.value)}
                        >
                            <option value="">Agent</option>
                            {agents.map((a) => (
                                <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                        </select>
                        <input
                            type="number"
                            min="0"
                            title="Kills"
                            value={p.kills}
                            onChange={(e) => setPlayerField(i, 'kills', e.target.value)}
                        />
                        <input
                            type="number"
                            min="0"
                            title="Deaths"
                            value={p.deaths}
                            onChange={(e) => setPlayerField(i, 'deaths', e.target.value)}
                        />
                        <input
                            type="number"
                            min="0"
                            title="Assists"
                            value={p.assists}
                            onChange={(e) => setPlayerField(i, 'assists', e.target.value)}
                        />
                        <button type="button" onClick={() => removePlayer(i)}>Remove</button>
                    </div>
                ))}
                <button type="button" onClick={addPlayer}>+ Add player</button>

                <div className="row">
                    <button type="submit">{editingId ? 'Save changes' : 'Add match'}</button>
                    {editingId && <button type="button" onClick={reset}>Cancel</button>}
                </div>
                {error && <p className="error">{error}</p>}
            </form>

            <h2>Matches</h2>
            <table>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Map</th>
                        <th>Score (A - B)</th>
                        <th>Winner</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    {matches.map((m) => (
                        <tr key={m.id}>
                            <td>{m.played_on}</td>
                            <td>{m.map_name}</td>
                            <td>{m.team_a_rounds} - {m.team_b_rounds}</td>
                            <td>{m.winner}</td>
                            <td>
                                <button onClick={() => setDetailsId(m.id)}>Details</button>
                                <button onClick={() => startEdit(m)}>Edit</button>
                                <button onClick={() => deleteMatch(m.id)}>Delete</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {detailsMatch && (
                <div className="modal-backdrop" onClick={() => setDetailsId(null)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2>Match #{detailsMatch.id}</h2>
                        <p>Date: {detailsMatch.played_on}</p>
                        <p>Map: {detailsMatch.map_name}</p>
                        <p>Score (A - B): {detailsMatch.team_a_rounds} - {detailsMatch.team_b_rounds}</p>
                        <p>
                            Winner:{' '}
                            {detailsMatch.winner === 'draw' ? 'Draw' : `Team ${detailsMatch.winner}`}
                        </p>

                        <h3>Players</h3>
                        {detailsMatch.players.length === 0 ? (
                            <p>No players were entered for this match.</p>
                        ) : (
                            ['A', 'B'].map((team) => {
                                const teamPlayers = detailsMatch.players.filter((p) => p.team === team)
                                const rounds = team === 'A' ? detailsMatch.team_a_rounds : detailsMatch.team_b_rounds
                                return (
                                    <div key={team}>
                                        <h4>
                                            Team {team} - {rounds} rounds
                                            {detailsMatch.winner === team ? ' (Winner)' : ''}
                                        </h4>
                                        {teamPlayers.length === 0 ? (
                                            <p>No players entered for this team.</p>
                                        ) : (
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th>Player</th>
                                                        <th>Agent</th>
                                                        <th>Kills</th>
                                                        <th>Deaths</th>
                                                        <th>Assists</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {teamPlayers.map((p) => (
                                                        <tr key={p.id}>
                                                            <td>{p.player_name}</td>
                                                            <td>{agentName(p.agent_id)}</td>
                                                            <td>{p.kills}</td>
                                                            <td>{p.deaths}</td>
                                                            <td>{p.assists}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                )
                            })
                        )}

                        <div className="row">
                            <button onClick={() => setDetailsId(null)}>Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default MatchManager