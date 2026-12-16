"""Operator-only. Prepare at most one public recording per invocation."""
import argparse
import json
import os
from pathlib import Path

from dotenv import load_dotenv

from . import neural


def main():
    load_dotenv(neural.ROOT.parent / ".env")
    parser = argparse.ArgumentParser()
    parser.add_argument("--free-project-confirmed", required=True, action="store_true")
    parser.add_argument("--index", type=int, default=0, choices=range(len(neural.VOICE["library"])))
    args = parser.parse_args()
    if not os.getenv("GEMINI_API_KEY"):
        raise SystemExit("GEMINI_API_KEY ausente no backend.")
    if os.getenv("TTS_FREE_VERIFIED") != "1" and args.index != 0:
        raise SystemExit("Primeiro valide a saudação no plano gratuito.")
    text = neural.VOICE["library"][args.index]
    key = neural.digest(text)
    if key in neural.STATIC:
        print("Já consta na biblioteca. Nenhuma chamada necessária.")
        return
    path = Path(__file__).resolve().parents[1] / "public" / "voice" / (key + ".wav")
    path.parent.mkdir(exist_ok=True)
    if path.exists():
        neural.wav(path.read_bytes(), "audio/wav")
    else:
        response = neural.resolve(text, "library-preparation", probe=args.index == 0)
        if response.status_code != 200:
            raise SystemExit("Áudio indisponível.")
        path.write_bytes(response.body)
        print("Origem:", "cache" if response.headers.get("X-Cache") else "Gemini TTS")
    neural.STATIC[key] = "/voice/" + path.name
    (neural.ROOT / "recordings.json").write_text(json.dumps(neural.STATIC, indent=2) + "\n")
    print("Confira o conteúdo antes de publicar:", path.name)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        raise SystemExit("Preparação bloqueada. Confira cota, armazenamento e acesso ao modelo.") from None
