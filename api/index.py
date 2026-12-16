from backend.neural import speech
from backend.main import app, chat, health

# Rotas utilizadas pelo frontend na Vercel.
app.add_api_route(
    "/api/chat",
    chat,
    methods=["POST"]
)

app.add_api_route(
    "/api/health",
    health,
    methods=["GET"]
)
app.add_api_route("/api/tts", speech, methods=["POST"])
