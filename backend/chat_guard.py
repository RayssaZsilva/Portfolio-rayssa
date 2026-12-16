"""Bound the public chat per warm process. Shared quotas belong at the edge."""
from collections import deque
from threading import Lock
from time import monotonic

from starlette.datastructures import Headers
from starlette.responses import JSONResponse

MAX_BODY = 512 * 1024


class ChatGuard:
    def __init__(self, app, origins, per_client=20, total=120):
        self.app = app
        self.origins = origins
        self.per_client = per_client
        self.total = total
        self.recent = deque()
        self.lock = Lock()

    def accept(self, client):
        with self.lock:
            now = monotonic()
            while self.recent and self.recent[0][0] <= now - 60:
                self.recent.popleft()
            if len(self.recent) >= self.total or sum(ip == client for _, ip in self.recent) >= self.per_client:
                return False
            self.recent.append((now, client))
            return True

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST" or scope["path"].rstrip("/") not in ("/chat", "/api/chat", "/tts", "/api/tts"):
            return await self.app(scope, receive, send)

        async def reject(status, code):
            headers = {"Retry-After": "60"} if status == 429 else {}
            await JSONResponse({"detail": code}, status, headers)(scope, receive, send)

        headers = Headers(scope=scope)
        if headers.get("sec-fetch-site") == "cross-site" and headers.get("origin") not in self.origins:
            return await reject(403, "invalid_origin")
        if headers.get("content-type", "").partition(";")[0].strip().lower() != "application/json":
            return await reject(415, "invalid_content_type")
        # Trust only the peer provided by the ASGI server, never arbitrary client headers.
        peer = scope.get("client")
        if not self.accept((scope["path"].rstrip("/").endswith("/tts"), peer[0] if peer else None)):
            return await reject(429, "rate_limit")

        # Bound actual bytes, including requests without Content-Length.
        body = bytearray()
        while True:
            event = await receive()
            if event["type"] == "http.disconnect":
                return
            chunk = event.get("body", b"")
            if len(body) + len(chunk) > MAX_BODY:
                return await reject(413, "request_too_large")
            body.extend(chunk)
            if not event.get("more_body"):
                break

        async def replay():
            nonlocal body
            if body is None:
                return await receive()
            data, body = bytes(body), None
            return {"type": "http.request", "body": data, "more_body": False}

        await self.app(scope, replay, send)
