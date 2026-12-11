from datetime import date
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import case, func, text

app = Flask(__name__, static_folder="../dist", static_url_path="")
CORS(app)
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///valorant_tracker.db"
db = SQLAlchemy(app)


class Agent(db.Model):
    __tablename__ = "agents"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    role = db.Column(db.String(20), nullable=False)


class GameMap(db.Model):
    __tablename__ = "maps"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)


class Match(db.Model):
    __tablename__ = "matches"
    id = db.Column(db.Integer, primary_key=True)
    played_on = db.Column(db.Date, nullable=False)
    map_id = db.Column(db.Integer, db.ForeignKey("maps.id"), nullable=False)
    team_a_rounds = db.Column(db.Integer, nullable=False)
    team_b_rounds = db.Column(db.Integer, nullable=False)
    players = db.relationship("MatchPlayer", backref="match", cascade="all, delete-orphan")
    __table_args__ = (
        db.Index("ix_matches_played_on", "played_on"),
        db.Index("ix_matches_map_played", "map_id", "played_on"),
    )


class MatchPlayer(db.Model):
    __tablename__ = "match_players"
    id = db.Column(db.Integer, primary_key=True)
    match_id = db.Column(db.Integer, db.ForeignKey("matches.id"), nullable=False)
    agent_id = db.Column(db.Integer, db.ForeignKey("agents.id"), nullable=False)
    player_name = db.Column(db.String(50), nullable=False)
    team = db.Column(db.String(1), nullable=False)  # "A" or "B"
    kills = db.Column(db.Integer, nullable=False, default=0)
    deaths = db.Column(db.Integer, nullable=False, default=0)
    assists = db.Column(db.Integer, nullable=False, default=0)
    __table_args__ = (
        db.Index("ix_match_players_match_agent", "match_id", "agent_id"),
    )


AGENTS = [
    ("Phoenix", "Duelist"), ("Jett", "Duelist"), ("Reyna", "Duelist"),
    ("Raze", "Duelist"), ("Yoru", "Duelist"), ("Neon", "Duelist"),
    ("Iso", "Duelist"), ("Waylay", "Duelist"),
    ("Sova", "Initiator"), ("Breach", "Initiator"), ("Skye", "Initiator"),
    ("KAY/O", "Initiator"), ("Fade", "Initiator"), ("Gekko", "Initiator"),
    ("Tejo", "Initiator"),
    ("Brimstone", "Controller"), ("Viper", "Controller"), ("Omen", "Controller"),
    ("Astra", "Controller"), ("Harbor", "Controller"), ("Clove", "Controller"),
    ("Miks", "Controller"),
    ("Killjoy", "Sentinel"), ("Cypher", "Sentinel"), ("Sage", "Sentinel"),
    ("Chamber", "Sentinel"), ("Deadlock", "Sentinel"), ("Vyse", "Sentinel"),
    ("Veto", "Sentinel"), ("Hush", "Duelist"),
]

MAPS = [
    "Abyss", "Ascent", "Bind", "Breeze", "Corrode", "Fracture", "Haven",
    "Icebox", "Lotus", "Pearl", "Split", "Summit", "Sunset",
]


def seed_data():
    existing_agents = {a.name for a in Agent.query.all()}
    for name, role in AGENTS:
        if name not in existing_agents:
            db.session.add(Agent(name=name, role=role))
    existing_maps = {m.name for m in GameMap.query.all()}
    for name in MAPS:
        if name not in existing_maps:
            db.session.add(GameMap(name=name))
    db.session.commit()


with app.app_context():
    db.create_all()
    for table in (Match.__table__, MatchPlayer.__table__):
        for index in table.indexes:
            index.create(bind=db.engine, checkfirst=True)
    seed_data()


@app.route("/api/agents")
def list_agents():
    agents = Agent.query.order_by(Agent.name).all()
    return jsonify([{"id": a.id, "name": a.name, "role": a.role} for a in agents])


@app.route("/api/maps")
def list_maps():
    maps = GameMap.query.order_by(GameMap.name).all()
    return jsonify([{"id": m.id, "name": m.name} for m in maps])


def match_to_dict(m):
    a, b = m.team_a_rounds, m.team_b_rounds
    return {
        "id": m.id,
        "played_on": m.played_on.isoformat(),
        "map_id": m.map_id,
        "map_name": db.session.get(GameMap, m.map_id).name,
        "team_a_rounds": a,
        "team_b_rounds": b,
        "winner": "A" if a > b else "B" if b > a else "draw",
        "players": [
            {
                "id": p.id,
                "player_name": p.player_name,
                "agent_id": p.agent_id,
                "team": p.team,
                "kills": p.kills,
                "deaths": p.deaths,
                "assists": p.assists,
            }
            for p in m.players
        ],
    }


def fill_match(match, data):
    # Copies the request data onto a match. Raises an error if anything is invalid.
    if db.session.get(GameMap, int(data["map_id"])) is None:
        raise ValueError("Unknown map")
    match.played_on = date.fromisoformat(data["played_on"])
    match.map_id = int(data["map_id"])
    match.team_a_rounds = int(data["team_a_rounds"])
    match.team_b_rounds = int(data["team_b_rounds"])
    match.players.clear()
    for p in data.get("players", []):
        if p["team"] not in ("A", "B"):
            raise ValueError("Team must be A or B")
        if db.session.get(Agent, int(p["agent_id"])) is None:
            raise ValueError("Unknown agent")
        match.players.append(MatchPlayer(
            player_name=p["player_name"],
            agent_id=int(p["agent_id"]),
            team=p["team"],
            kills=int(p.get("kills", 0)),
            deaths=int(p.get("deaths", 0)),
            assists=int(p.get("assists", 0)),
        ))


@app.route("/api/matches")
def list_matches():
    matches = Match.query.order_by(Match.played_on.desc()).all()
    return jsonify([match_to_dict(m) for m in matches])


@app.route("/api/matches/<int:match_id>")
def get_match(match_id):
    return jsonify(match_to_dict(db.get_or_404(Match, match_id)))


@app.route("/api/matches", methods=["POST"])
def create_match():
    match = Match()
    try:
        fill_match(match, request.get_json())
    except (KeyError, ValueError, TypeError):
        db.session.rollback()
        return jsonify({"error": "Invalid match data"}), 400
    db.session.add(match)
    db.session.commit()
    return jsonify(match_to_dict(match)), 201


@app.route("/api/matches/<int:match_id>", methods=["PUT"])
def update_match(match_id):
    match = db.get_or_404(Match, match_id)
    try:
        fill_match(match, request.get_json())
    except (KeyError, ValueError, TypeError):
        db.session.rollback()
        return jsonify({"error": "Invalid match data"}), 400
    db.session.commit()
    return jsonify(match_to_dict(match))


@app.route("/api/matches/<int:match_id>", methods=["DELETE"])
def delete_match(match_id):
    match = db.get_or_404(Match, match_id)
    db.session.delete(match)
    db.session.commit()
    return jsonify({"deleted": match_id})


@app.route("/api/report")
def report():
    if request.args.get("on_date") and (request.args.get("date_from") or request.args.get("date_to")):
        return jsonify({"error": "Use either a date or a date range, not both"}), 400
    conditions = []
    where_parts = []
    params = {}
    try:
        if request.args.get("map_id"):
            map_id = int(request.args["map_id"])
            conditions.append(Match.map_id == map_id)
            where_parts.append("m.map_id = :map_id")
            params["map_id"] = map_id
        if request.args.get("on_date"):
            on_date = date.fromisoformat(request.args["on_date"])
            conditions.append(Match.played_on == on_date)
            where_parts.append("m.played_on = :on_date")
            params["on_date"] = on_date.isoformat()
        if request.args.get("date_from"):
            date_from = date.fromisoformat(request.args["date_from"])
            conditions.append(Match.played_on >= date_from)
            where_parts.append("m.played_on >= :date_from")
            params["date_from"] = date_from.isoformat()
        if request.args.get("date_to"):
            date_to = date.fromisoformat(request.args["date_to"])
            conditions.append(Match.played_on <= date_to)
            where_parts.append("m.played_on <= :date_to")
            params["date_to"] = date_to.isoformat()
        if request.args.get("agent_id"):
            agent_id = int(request.args["agent_id"])
            conditions.append(Match.players.any(MatchPlayer.agent_id == agent_id))
            where_parts.append(
                "EXISTS (SELECT 1 FROM match_players f "
                "WHERE f.match_id = m.id AND f.agent_id = :agent_id)"
            )
            params["agent_id"] = agent_id
    except ValueError:
        return jsonify({"error": "Invalid filter"}), 400

    where_sql = " AND ".join(where_parts) if where_parts else "1 = 1"

    matches = (
        Match.query.filter(*conditions)
        .order_by(Match.played_on.desc(), Match.id.desc())
        .all()
    )

    top_agent = db.session.execute(
        text(
            "SELECT a.name, COUNT(p.id) AS times_played "
            "FROM match_players p "
            "JOIN matches m ON p.match_id = m.id "
            "JOIN agents a ON p.agent_id = a.id "
            f"WHERE {where_sql} "
            "GROUP BY a.id, a.name "
            "ORDER BY times_played DESC, a.name "
            "LIMIT 1"
        ),
        params,
    ).first()

    highest_kills = db.session.execute(
        text(
            "SELECT MAX(p.kills) "
            "FROM match_players p "
            "JOIN matches m ON p.match_id = m.id "
            f"WHERE {where_sql}"
        ),
        params,
    ).scalar()

    return jsonify({
        "stats": {
            "matches": len(matches),
            "top_agent": top_agent[0] if top_agent else None,
            "top_agent_plays": top_agent[1] if top_agent else 0,
            "highest_kills": highest_kills,
        },
        "matches": [match_to_dict(m) for m in matches],
    })


@app.route("/")
def home():
    return app.send_static_file("index.html")


if __name__ == "__main__":
    app.run(debug=True, port=5000)