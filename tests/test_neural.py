import io
import os
import unittest
import wave
from unittest.mock import patch, Mock
from fastapi.testclient import TestClient
from api.index import app
from backend import neural as n


class Neural(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.text = n.VOICE["library"][0]
        self.data = n.wav(bytes(4000), "audio/L16;codec=pcm;rate=24000")
        env = patch.dict(os.environ, GEMINI_API_KEY="test", TTS_FREE_VERIFIED="1", KV_REST_API_URL="https://test.invalid")
        env.start()
        self.addCleanup(env.stop)

    def test_permissions(self):
        with patch.object(n, "generate") as gen:
            for payload in [{"text":"texto livre"}, {"text":"outro", "token":n.signature("texto")},
                            {"text":"texto", "token":n.signature("texto", 1000000000)},
                            {"text":self.text, "voice":"other"}]:
                self.assertIn(self.client.post("/api/tts",json=payload).status_code, (403,422))
            gen.assert_not_called()
        self.assertTrue(n.authorized("Texto.", n.signature("Texto.")))

    def test_audio(self):
        with wave.open(io.BytesIO(self.data)) as f:
            self.assertEqual(f.getframerate(), 24000)
            self.assertEqual(f.getnframes(), 2000)
        for mime in ("text/html", "audio/L16", "audio/L16;rate=48000;channels=2"):
            with self.assertRaises(ValueError):
                n.wav(bytes(4000), mime)
        with patch.object(n.genai, "Client") as client:
            call = client.return_value.__enter__.return_value.models.generate_content
            call.return_value.candidates = [Mock(content=Mock(parts=[
                Mock(inline_data=Mock(data=bytes(4000), mime_type="audio/L16;rate=24000"))]))]
            self.assertEqual(n.generate(self.text), self.data)
            config = call.call_args.kwargs["config"]
            self.assertEqual(config.speech_config.voice_config.prebuilt_voice_config.voice_name, "Sulafat")
            self.assertEqual(config.temperature, 1)
            self.assertEqual(client.call_args.kwargs["http_options"].api_version, "v1beta")

    def test_static(self):
        with patch.dict(n.STATIC, {n.digest(self.text):"/voice/clip.wav"}), patch.object(n,"generate") as gen:
            self.assertEqual(n.resolve(self.text,"test").status_code,204)
            gen.assert_not_called()

    def test_fail_closed(self):
        with patch.object(n,"generate") as gen, patch.object(n,"redis",return_value=None), patch.dict(os.environ,TTS_FREE_VERIFIED="0"):
            self.assertEqual(self.client.post("/api/tts",json={"text":self.text}).status_code,503)
            gen.assert_not_called()

    def test_throttle(self):
        err = n.errors.ClientError(429, {"error":{"message":"limited"}}, Mock(headers={"Retry-After":"93"}))
        with patch.object(n,"generate",side_effect=err) as gen, patch.object(n,"redis",return_value=0) as store:
            response = self.client.post("/tts",json={"text":self.text})
            self.assertEqual(response.status_code,429)
            self.assertEqual(response.headers["retry-after"],"93")
            gen.assert_called_once()
            store.assert_any_call("SET",n.PREFIX+"cool","1","EX",93)

    @unittest.skipUnless(os.getenv("TEST_REDIS_SOCKET"), "requires isolated Redis unix socket")
    def test_atomic(self):
        import redis
        import uuid
        db = redis.Redis(unix_socket_path=os.environ["TEST_REDIS_SOCKET"],decode_responses=True)
        with patch.object(n,"redis",db.execute_command), patch.object(n,"PREFIX",uuid.uuid4().hex), \
                patch.object(n,"generate",return_value=self.data) as gen, patch.dict(os.environ,TTS_DAILY="5"):
            for peer in ("a","b"):
                self.assertEqual(n.resolve(self.text,peer).body,self.data)
            gen.assert_called_once()
            with self.assertRaises(n.HTTPException) as exc:
                n.resolve(n.VOICE["library"][1],"c")
            self.assertEqual(exc.exception.status_code,429)
            self.assertEqual(n.resolve(self.text,"d").body,self.data)
            gen.assert_called_once()
            with patch.dict(os.environ,TTS_DAILY="10"):
                args = ("EVAL",n.RESERVE,1,n.PREFIX,"p",6,2,3,2,"same")
                self.assertEqual(db.execute_command(*args,"one",100,10000),0)
                self.assertGreater(db.execute_command(*args,"two",100,10000),0)
