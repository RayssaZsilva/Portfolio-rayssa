import test from "node:test";
import assert from "node:assert/strict";
import { animations, createRaia, valid } from "../src/raia/controllers/index.ts";
import { model } from "../src/raia/avatar/model.ts";
import { animate } from "../src/raia/animations/index.ts";
import { PerspectiveCamera, Vector2, Vector3 } from "three";
test("Validação e comandos atômicos", () => {
  const api = createRaia(),
    initial = api.get();
  for (const item of [
    null,
    {},
    [],
    { message: 2 },
    { message: "a".repeat(501) },
    { emotion: "bad" },
    { animation: "invalid" },
    { action: { type: "point", direction: "x" } },
    { script: "bad" },
  ]) {
    assert.equal(valid(item), false);
    assert.equal(api.run(item), false);
    assert.equal(api.get(), initial);
  }
  assert(
    api.run({
      message: "Olá",
      animation: "wave",
      emotion: "happy",
      action: null,
    }),
  );
  assert.equal(api.get().emotion, "happy");
  assert(api.run({ action: { type: "point", direction: "left" } }));
  assert.equal(api.get().direction, "left");
});
test("Controles isolados e cancelamento de inscrição", () => {
  const a = createRaia(),
    b = createRaia();
  let count = 0;
  const done = a.subscribe(() => count++);
  a.setCursorTracking(false);
  done();
  a.float(false);
  a.quality(false);
  a.lighting(0.5);
  assert.equal(count, 1);
  assert(b.get().tracking);
  assert(!a.get().floating);
  assert(!a.get().quality);
  assert.equal(a.get().light, 0.5);
});
const root = model(),
  api = createRaia(),
  frame = animate(root, api),
  camera = new PerspectiveCamera(26, 1, 0.1, 100);
camera.position.z = 17;
camera.updateMatrixWorld();
function advance(n) {
  for (let j = 0; j < n; j++)
    frame(1 / 60, camera, new Vector2(), false, false);
  root.updateMatrixWorld();
}
test("Modelo finito, dez dedos com três articulações", () => {
  let joints = 0;
  root.traverse((o) => {
    if (o.name.startsWith("bend")) joints++;
    if (o.isMesh)
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
  });
  assert.equal(joints, 30);
});
test("Gestos retornam ao repouso", () => {
  for (const a of animations) {
    api.play(a);
    advance(370);
    assert.equal(api.get().animation, "idle");
  }
});
test("Poses do braço e dos dedos", () => {
  api.think();
  advance(90);
  const hand = root.getObjectByName("hand1").getWorldPosition(new Vector3());
  assert(hand.y > 0.12 && hand.z > 0.65);
  api.wave();
  advance(90);
  assert(
    root.getObjectByName("hand1").getWorldPosition(new Vector3()).x > 1.14,
  );
  api.point("left");
  advance(100);
  assert(Math.abs(root.getObjectByName("bend-1_0_0").rotation.x) < 0.01);
  assert(root.getObjectByName("bend-1_2_1").rotation.x < -0.8);
});
test("Acompanhamento respeita o cursor e a orientação após 360 graus", () => {
  api.play("idle");
  api.setCursorTracking(true);
  for (const angle of [0, Math.PI, 2 * Math.PI]) {
    root.rotation.y = angle;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 88; k++)
        frame(1 / 60, camera, new Vector2(0.9 * side, 0.5), false, false);
      const eye = root.getObjectByName("eye1");
      if (angle === Math.PI) assert(Math.abs(eye.position.x) < 0.001);
      else {
        assert(eye.position.x * side > 0.02);
        assert(root.getObjectByName("head").rotation.y * side > 0.1);
      }
    }
  }
  api.setCursorTracking(false);
  advance(90);
  assert(Math.abs(root.getObjectByName("eye1").position.x) < 0.001);
});
test("Malhas contínuas dos dedos têm pesos normalizados e deformação finita", () => {
  let count = 0;
  api.point("right");
  advance(90);
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    count++;
    assert.equal(o.skeleton.bones.length, 3);
    const w = o.geometry.attributes.skinWeight;
    for (let i = 0; i < w.count; i++) {
      assert(Math.abs(w.getX(i) + w.getY(i) - 1) < 1e-5);
      assert(
        o.getVertexPosition(i, new Vector3()).toArray().every(Number.isFinite),
      );
    }
  });
  assert.equal(count, 10);
});
test("Piscada fecha e reabre os dois olhos, sem deslocar a pele", () => {
  const avatar = model(),
    c = createRaia(),
    tick = animate(avatar, c);
  const eyes = avatar.getObjectsByProperty("name", "facialSurface").slice(0, 2);
  assert.equal(eyes.length, 2);
  const heights = [];
  for (let j = 0; j < 240; j++) {
    tick(1 / 60, camera, new Vector2(0.35, 0.2), false, false);
    assert.equal(
      avatar.getObjectByName("lid1").scale.y,
      avatar.getObjectByName("lid-1").scale.y,
    );
    const g = eyes[0].geometry;
    g.computeBoundingBox();
    heights.push(g.boundingBox.max.y - g.boundingBox.min.y);
  }
  assert(Math.min(...heights) < 0.1);
  assert(heights.at(-1) > 0.38);
});
test("Flutuação e ondulação independentes, com redução de movimento", () => {
  const avatar = model(),
    c = createRaia(),
    tick = animate(avatar, c);
  c.play("idle");
  const positions = [],
    tails = [];
  for (let j = 0; j < 180; j++) {
    tick(1 / 60, camera, new Vector2(), false, false);
    positions.push(avatar.position.y);
    tails.push(avatar.getObjectByName("flow0").morphTargetInfluences[0]);
  }
  assert(Math.max(...positions) - Math.min(...positions) > 0.12);
  assert(Math.max(...tails) - Math.min(...tails) > 0.85);
  assert.notEqual(
    tails.at(-1),
    avatar.getObjectByName("flow1").morphTargetInfluences[0],
  );
  c.float(false);
  for (let j = 0; j < 90; j++) tick(1 / 60, camera, new Vector2(), false, true);
  assert(Math.abs(avatar.position.y) < 0.001);
  assert.equal(
    tails.at(-1),
    avatar.getObjectByName("flow0").morphTargetInfluences[0],
  );
});
test("API, saudação e expressões do rosto", () => {
  const c = createRaia();
  assert.match(c.get().message, /Olá! Eu sou a raIA/);
  for (const [fn, action] of Object.entries({
    wave: "wave",
    think: "think",
    speak: "speak",
    smile: "smile",
    celebrate: "celebrate",
    sayGoodbye: "goodbye",
  })) {
    c[fn]();
    assert.equal(c.get().animation, action);
  }
  c.setEmotion("happy");
  c.showMessage("Teste");
  assert.equal(c.get().message, "Teste");
  assert.equal(c.get().emotion, "happy");
  api.smile();
  advance(90);
  const mouth = root.getObjectByName("mouth"),
    width = mouth.scale.x;
  api.play("curious");
  advance(90);
  assert(mouth.scale.x < width * 0.6);
  api.speak();
  const samples = [];
  for (let i = 0; i < 80; i++) {
    advance(1);
    samples.push(mouth.scale.y);
  }
  assert(Math.max(...samples) - Math.min(...samples) > 0.09);
});
import { states, expressions } from "../src/raia/controllers/behavior.ts";
test("Prioridade, duração e interrupção de curiosidade", () => {
  const c = createRaia();
  assert.equal(c.get().state, "greeting");
  c.tune("duration", 2);
  c.tick(2, false);
  c.tick(41, false);
  assert.equal(c.get().state, "curious");
  c.activity();
  assert.equal(c.get().state, "idle");
  assert(c.react());
  assert(c.transition("speaking"));
  assert(!c.react());
  c.wave();
  assert(!c.transition("thinking"));
  assert.equal(c.get().state, "greeting");
  c.tick(1.99, false);
  assert.equal(c.get().state, "greeting");
  c.tick(0.02, false);
  c.tick(90, true);
  assert.equal(c.get().state, "idle");
});
test("Nove estados, oito expressões e limites", () => {
  const c = createRaia();
  for (const [state, gesture] of Object.entries(states)) {
    assert(c.transition(state, "manual"));
    assert.equal(c.get().animation, gesture);
    assert.equal(c.get().state, state);
  }
  for (const emotion of expressions) {
    c.setEmotion(emotion);
    assert.equal(c.get().emotion, emotion);
    assert.equal(c.get().animation, "idle");
  }
  c.tune("speed", 30);
  c.tune("intensity", -1);
  assert.equal(c.get().speed, 1.75);
  assert.equal(c.get().intensity, 0.25);
});
test("Saída do cursor e amplitude de voz", () => {
  const c = createRaia(),
    r = model(),
    step = animate(r, c),
    pointer = new Vector2(1, 0.4);
  function frames(inside) {
    for (let k = 0; k < 75; k++)
      step(1 / 60, camera, pointer, false, false, inside);
  }
  c.speak("Oi!");
  c.setSpeechLevel(1);
  frames(true);
  assert(r.getObjectByName("eye1").position.x > 0.02);
  const mouth = r.getObjectByName("mouth");
  assert(mouth.scale.y > 1.2);
  c.setSpeechLevel(0);
  frames(false);
  assert(mouth.scale.y < 0.35);
  assert(Math.abs(r.getObjectByName("eye1").position.x) < 0.001);
});

import { createGaze } from "../src/raia/controllers/gaze.ts";

test("Olhar global acompanha o centro real, rolagem, redimensionamento e saída", t => {
  const win = new EventTarget();
  globalThis.window = win;
  globalThis.document = new EventTarget();
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.ResizeObserver;
  });
  const gaze = createGaze();
  let reads = 0;
  const rect = { left: 550, top: 200, width: 300, height: 400 };
  const canvas = { getBoundingClientRect() { reads++; return rect; } };
  const disconnect = gaze.connect(canvas);
  const move = (clientX, clientY, pointerType = "mouse") =>
    win.dispatchEvent(Object.assign(new Event("pointermove"), {clientX, clientY, pointerType}));
  move(300, 20, "touch");
  assert.equal(gaze.sample(canvas), false);
  move(100,400);
  move(700,400);
  assert.equal(reads, 0);
  assert(gaze.sample(canvas));
  assert.equal(gaze.direction.length(), 0);
  gaze.sample(canvas);
  assert.equal(reads, 1);
  rect.top -= 150;
  win.dispatchEvent(new Event("scroll"));
  gaze.sample(canvas);
  assert(gaze.direction.y < 0);
  rect.left += 200;
  win.dispatchEvent(new Event("resize"));
  gaze.sample(canvas);
  assert(gaze.direction.x < 0);
  win.dispatchEvent(Object.assign(new Event("pointerout"), { pointerType:"mouse", relatedTarget:canvas }));
  assert(gaze.sample(canvas));
  win.dispatchEvent(Object.assign(new Event("pointerout"), { pointerType:"mouse", relatedTarget:null }));
  assert.equal(gaze.sample(canvas), false);
  move(600,250);
  win.dispatchEvent(new Event("blur"));
  assert.equal(gaze.sample(canvas), false);
  disconnect();
  move(10,10);
  assert.equal(gaze.sample(canvas), false);
});

test("Olhos, cabeça e tronco seguem quatro direções sem deslocar a raiz ou cancelar gestos", () => {
  const c = createRaia(), r = model(), update = animate(r, c);
  const eye = r.getObjectByName("eye1"), head = r.getObjectByName("head");
  const torso = r.getObjectByName("torso");
  function run(x, y, count, present = true) {
    const p = new Vector2(x,y);
    for (let i=0; i<count; i++) update(1/60, camera, p, false, false, present);
  }
  c.play("idle");
  for (const sign of [-1,1]) {
    run(sign*8,0,90);
    assert(eye.position.x * sign > .04 && head.rotation.y * sign > .18);
    assert(torso.rotation.y * sign > .04 && Math.abs(torso.rotation.y) <= .052);
    run(0,sign*8,90);
    assert(eye.position.y * sign > .03 && head.rotation.x * sign < -.1);
    assert(torso.rotation.x * sign < -.02 && Math.abs(torso.rotation.x) <= .023);
  }
  c.play("wave");
  run(0,0,1,false);
  assert(eye.position.y > .02);
  run(0,0,85,false);
  assert.equal(c.get().animation,"wave");
  assert(Math.abs(eye.position.y) < .001 && Math.abs(torso.rotation.x) < .001);
  assert.equal(r.rotation.y,0);
  assert.equal(r.position.x,0);
  assert.equal(r.position.z,0);
});
