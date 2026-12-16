import config from "../../backend/knowledge/voice.json";
import recordings from "../../backend/knowledge/recordings.json";

const maxBytes = 12 * 1024 * 1024;
const lifetime = 7 * 86400000;
let epoch = 0;
let cooldown = 0;
const pending = new Map();
export const metrics = { library: 0, hits: 0, misses: 0, saved: 0, fallback: 0, limits: 0 };

export async function audioKey(text) {
  const {version, model, voice, language, temperature, instructions, format} = config;
  const bytes = new TextEncoder().encode(JSON.stringify([version, model, voice, language, temperature, instructions, format, text]));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}

// Only the fixed public catalogue may enter IndexedDB.
function storage(key, blob) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("raia-audio", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("clips");
    open.onerror = open.onblocked = reject;
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("clips", "readwrite");
      db.close();
      let found;
      tx.oncomplete = () => resolve(found);
      tx.onabort = reject;
      const store = tx.objectStore("clips");
      if (!key) return store.clear();
      const request = store.getAll();
      request.onsuccess = () => {
        let bytes = blob?.size || 0;
        for (const row of request.result.sort((a,b) => b.time - a.time)) {
          if (row.version !== config.version || Date.now() - row.time >= lifetime ||
              (blob && key === row.key) || bytes + row.blob.size > maxBytes) {
            store.delete(row.key);
          } else {
            bytes += row.blob.size;
            if (key === row.key) found = row.blob;
          }
        }
        if (blob) store.put({ key, blob, version: config.version, time: Date.now() }, key);
      };
    };
  });
}

export function clearAudio() {
  epoch++;
  return storage().catch(() => {});
}

async function wave(response) {
  if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/wav")) throw Error();
  const blob = await response.blob();
  if (blob.size <= 44 || blob.size > 2800044 || await blob.slice(0,4).text() !== "RIFF") throw Error();
  return blob;
}

async function resolveClip(key, text, token, shared, signal, generation) {
  if (recordings[key]) {
    try {
      const clip = await wave(await fetch(recordings[key], { signal }));
      metrics.library++;
      metrics.saved++;
      return clip;
    } catch { signal.throwIfAborted(); }
  }
  if (shared) {
    const hit = await storage(key).catch(() => null);
    if (hit) {
      metrics.hits++;
      metrics.saved++;
      return hit;
    }
    metrics.misses++;
  }
  signal.throwIfAborted();
  if (text === config.greeting) throw Error();
  if (Date.now() < cooldown) throw Error();
  const response = await fetch("/api/tts", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({text, token}), signal, cache: "no-store",
  });
  if (response.status === 204) {
    const path = response.headers.get("X-Clip");
    if (path !== "/voice/" + key + ".wav") throw Error();
    const clip = await wave(await fetch(path, {signal}));
    metrics.library++;
    metrics.saved++;
    return clip;
  }
  if (response.status === 429) {
    metrics.limits++;
    cooldown = Date.now() + 1000 * (Number(response.headers.get("Retry-After")) || 60);
  }
  const clip = await wave(response);
  if (response.headers.get("X-Cache") === "hit") metrics.saved++;
  if (shared && generation === epoch) await storage(key, clip).catch(() => {});
  return clip;
}

export async function clipFor(text, token, signal) {
  const shared = config.library.includes(text);
  if (!shared && !token) throw Error();
  const generation = epoch;
  const key = await audioKey(text);
  signal.throwIfAborted();
  if (pending.has(key)) {
    const clip = await pending.get(key);
    metrics.saved++;
    return clip;
  }
  const job = resolveClip(key, text, token, shared, signal, generation);
  pending.set(key, job);
  try { return await job; } finally { pending.delete(key); }
}

export function readAudio(engine, text, token, events) {
  if (!token && !config.library.includes(text)) {
    metrics.fallback++;
    return engine.read(text, events);
  }
  const controller = new AbortController();
  let player, url, cancelSpeech, finished = false;
  function release() {
    clearTimeout(timer);
    controller.abort();
    if (player) {
      player.onended = player.onerror = player.onplaying = null;
      player.pause();
      player.removeAttribute("src");
    }
    if (url) URL.revokeObjectURL(url);
  }
  function fallback() {
    if (finished) return;
    finished = true;
    release();
    metrics.fallback++;
    cancelSpeech = engine.read(text, events);
  }
  let timer = setTimeout(fallback, 19000);
  clipFor(text, token, controller.signal).then(blob => {
    if (finished) return;
    url = URL.createObjectURL(blob);
    player = new Audio(url);
    player.volume = 0.85;
    player.onplaying = () => {
      clearTimeout(timer);
      timer = setTimeout(fallback, 85000);
      events.start(text);
    };
    player.onerror = fallback;
    player.onended = () => {
      finished = true;
      release();
      events.done();
    };
    return player.play();
  }).catch(fallback);
  return () => {
    finished = true;
    release();
    cancelSpeech?.();
  };
}
