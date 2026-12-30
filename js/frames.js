/* Moves the frames around the title. */
(function () {
  const $ = (id) => document.getElementById(id);

  /* ---------- Drifting frames ----------
     They bounce off the edges, the title and each other,
     and can be picked up and thrown. */
  const hero = $("hero"), title = $("title"), TOP = 60, SPEED = 20;
  const START = [[0.04, 0.02], [0.96, 0.05], [0.9, 0.98], [0.06, 0.94], [0.5, 0.02]];
  let frames = [], area = {}, wall = {}, moving = true, last = 0;

  function measure() {
    area = { w: hero.clientWidth, h: hero.clientHeight - 44 };
    wall = { x: title.offsetLeft - title.offsetWidth / 2, y: title.offsetTop - title.offsetHeight / 2, w: title.offsetWidth, h: title.offsetHeight };
  }
  function layout() {
    measure();
    const old = new Map(frames.map((f) => [f.node, f]));
    frames = [...document.querySelectorAll(".floating")].map((node, i) => ({ node, i }))
      .filter((f) => f.node.offsetWidth)
      .map(({ node, i }) => {
        const w = node.offsetWidth, h = node.offsetHeight, a = 0.7 + i * 1.9, was = old.get(node);
        const f = was || { node, vx: Math.cos(a) * SPEED, vy: Math.sin(a) * SPEED };
        f.w = w; f.h = h;
        f.x = START[i][0] * (area.w - w);
        f.y = TOP + START[i][1] * (area.h - TOP - h);
        return f;
      });
    draw();
  }
  const draw = () => frames.forEach((f) => { f.node.style.transform = "translate(" + f.x.toFixed(1) + "px," + f.y.toFixed(1) + "px)"; });

  /* If box f overlaps box b, push it out along the shorter side */
  function bounce(f, b, share) {
    const dx = f.x + f.w / 2 - b.x - b.w / 2, dy = f.y + f.h / 2 - b.y - b.h / 2;
    const ox = (f.w + b.w) / 2 - Math.abs(dx), oy = (f.h + b.h) / 2 - Math.abs(dy);
    if (ox <= 0 || oy <= 0) return;
    const axis = ox < oy ? "x" : "y", v = "v" + axis, side = (axis === "x" ? dx : dy) < 0 ? -1 : 1, by = Math.min(ox, oy);
    if (!f.held) { f[axis] += side * by * share; f[v] = side * Math.abs(f[v]); }
    if (share < 1 && !b.held) { b[axis] -= side * by * share; b[v] = -side * Math.abs(b[v]); }
  }
  function keepInside(f) {
    if (f.x < 0) { f.x = 0; f.vx = Math.abs(f.vx); }
    if (f.x > area.w - f.w) { f.x = area.w - f.w; f.vx = -Math.abs(f.vx); }
    if (f.y < TOP) { f.y = TOP; f.vy = Math.abs(f.vy); }
    if (f.y > area.h - f.h) { f.y = area.h - f.h; f.vy = -Math.abs(f.vy); }
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (moving && !document.hidden && !document.querySelector("dialog[open]") && window.scrollY < area.h) {
      frames.forEach((f) => {
        if (f.held) return;
        const speed = Math.hypot(f.vx, f.vy) || 1, ease = 1 + (SPEED / speed - 1) * Math.min(1, dt * 1.5);
        f.vx *= ease; f.vy *= ease;
        f.x += f.vx * dt; f.y += f.vy * dt;
      });
      frames.forEach((f, i) => { for (let j = i + 1; j < frames.length; j++) bounce(f, frames[j], 0.5); });
      frames.forEach((f) => { if (!f.held) { bounce(f, wall, 1); keepInside(f); } });
      draw();
    }
    requestAnimationFrame(tick);
  }

  hero.addEventListener("pointerdown", (e) => {
    const f = frames.find((x) => x.node === e.target.closest(".floating"));
    if (!f) return;
    f.held = { dx: e.clientX - f.x, dy: e.clientY - f.y, t: e.timeStamp };
    f.node.setPointerCapture(e.pointerId);
    f.node.classList.add("held");
  });
  hero.addEventListener("pointermove", (e) => {
    const f = frames.find((x) => x.held && x.node === e.target);
    if (!f) return;
    const x = e.clientX - f.held.dx, y = e.clientY - f.held.dy, dt = Math.max(8, e.timeStamp - f.held.t) / 1000;
    const cap = (v) => Math.max(-600, Math.min(600, v));
    f.vx = cap((x - f.x) / dt); f.vy = cap((y - f.y) / dt);
    f.x = x; f.y = y; f.held.t = e.timeStamp;
    keepInside(f);
    draw();
  });
  function release(e) {
    const f = frames.find((x) => x.held && x.node === e.target);
    if (!f) return;
    f.held = null;
    f.node.classList.remove("held");
  }
  hero.addEventListener("pointerup", release);
  hero.addEventListener("pointercancel", release);

  function setMotion(on) {
    moving = on;
    document.documentElement.classList.toggle("still", !on);
    $("motion").textContent = on ? "עצירת התנועה" : "הפעלת התנועה";
  }
  $("motion").addEventListener("click", () => setMotion(!moving));
  setMotion(!matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* Phones change the height while scrolling, so only a new width resets the frames */
  let width = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; layout(); } else measure(); });
  const wordmark = title.querySelector("img");
  if (wordmark.complete) layout(); else wordmark.addEventListener("load", layout);
  if (document.fonts) document.fonts.ready.then(layout);
  requestAnimationFrame(tick);
})();
