/* Builds the page from content.js, opens books, and moves the frames. */
(function () {
  const $ = (id) => document.getElementById(id);

  /* Small helper: make an element with text and children */
  function el(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props || {});
    node.append(...children.filter(Boolean));
    return node;
  }

  /* ---------- Books ---------- */
  const CATEGORIES = [
    { key: "fruity",   label: "פירותיות",    icon: "scissors" },
    { key: "literary", label: "יפה ספרותית", icon: "cloud" },
    { key: "easy",     label: "קל לקריאה",   icon: "flower" },
    { key: "final",    label: "דירוג סופי",  icon: "heart" }
  ];
  const isRated = (v) => typeof v === "number";

  CONTENT.books.forEach((book) => {
    const cover = el("button", { type: "button", className: "cover ornate" });
    if (book.cover) {
      cover.append(el("img", { className: "art", src: book.cover, alt: book.title + ", " + book.author }));
    } else {
      cover.append(el("span", {},
        el("span", { className: "name", textContent: book.title }),
        el("span", { className: "by", textContent: book.author })));
    }
    cover.setAttribute("aria-haspopup", "dialog");
    cover.addEventListener("click", () => openBook(book));
    const hint = el("button", { type: "button", className: "open-hint", textContent: "תקציר ודירוגים", tabIndex: -1 });
    hint.addEventListener("click", () => openBook(book));
    $("shelf").append(el("li", {}, el("div", { className: "sway" }, cover), hint));
  });
  $("shelf").append(el("li", {}, el("div", { className: "cover empty" },
    el("span", {},
      el("span", { className: "name", textContent: CONTENT.nextBook || "?" }),
      el("span", { className: "by", textContent: "הספר הבא" })))));

  function icons(icon, value) {
    const row = el("div", { className: "icons" });
    row.setAttribute("role", "img");
    row.setAttribute("aria-label", isRated(value) ? value + " מתוך 5" : "עוד אין דירוג");
    for (let i = 0; i < 5; i++) {
      const cell = el("span", { className: "icon" }, el("img", { src: "images/" + icon + ".svg", alt: "" }));
      const part = Math.max(0, Math.min(1, (value || 0) - i));
      if (part > 0) {
        const full = el("img", { src: "images/" + icon + "-full.svg", alt: "" });
        /* Hebrew reads right to left, so halves fill from the right */
        full.style.clipPath = "inset(0 0 0 " + (1 - part) * 100 + "%)";
        cell.append(full);
      }
      row.append(cell);
    }
    return row;
  }

  function block(title, text, className) {
    return text ? el("div", { className: "block" },
      el("h3", { textContent: title }), el("p", { className: className || "", textContent: text })) : null;
  }

  const dialog = $("book");
  function openBook(book) {
    const anyRating = CONTENT.people.some((p) => CATEGORIES.some((c) => isRated((book.ratings[p.id] || {})[c.key])));
    const close = el("button", { type: "button", className: "close text-button", textContent: "חזרה למדף" });
    close.addEventListener("click", () => dialog.close());

    const scores = el("div", { className: "scores knot" },
      el("h3", { textContent: "הדירוגים שלנו" }),
      anyRating ? null : el("p", { className: "note", textContent: "עוד לא דירגנו את הספר הזה." }));
    CATEGORIES.forEach((c) => {
      scores.append(el("div", { className: "score" },
        el("h4", { textContent: c.label }),
        ...CONTENT.people.map((p) => el("div", { className: "who" },
          el("span", { textContent: p.name }),
          icons(c.icon, (book.ratings[p.id] || {})[c.key])))));
    });

    const heading = el("h2", { id: "book-title", textContent: book.title, tabIndex: -1 });
    $("book-page").replaceChildren(...[
      close,
      el("div", { className: "book-head" }, heading,
        el("p", { textContent: book.author }),
        book.details ? el("p", { textContent: book.details }) : null,
        el("img", { className: "rule", src: "images/rule.svg", alt: "" })),
      block("על מה הספר?", book.summary),
      scores,
      block("ציטוט", book.quote, "quote"),
      block("הדמות האהובה", book.favorite),
      block("האם נקרא שוב?", book.again)
    ].filter(Boolean));
    dialog.showModal();
    dialog.scrollTop = 0;
    heading.focus({ preventScroll: true });
    document.documentElement.style.overflow = "hidden";
  }
  dialog.addEventListener("close", () => { document.documentElement.style.overflow = ""; });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  /* ---------- About us ---------- */
  const DRAWINGS = ["reader-sitting", "reader-standing"];
  CONTENT.people.forEach((person, i) => {
    const drawing = () => el("img", { className: "drawing", src: "images/" + DRAWINGS[i % 2] + ".svg", alt: "" });
    let picture = drawing();
    if (person.photo) {
      picture = el("img", { className: "photo", src: person.photo, alt: person.name });
      picture.addEventListener("error", () => picture.replaceWith(drawing()), { once: true });
    }
    $("faces").append(el("div", { className: "face sway" },
      el("div", { className: "portrait" }, picture, el("img", { className: "edge", src: "images/frame-scallop.svg", alt: "" })),
      el("h3", { textContent: person.name }),
      person.about ? el("p", { textContent: person.about }) : null));
  });

  /* ---------- Drifting frames ----------
     They bounce off the edges, the title and each other,
     and can be picked up and thrown. */
  const hero = $("hero"), title = $("title"), TOP = 60, SPEED = 20;
  const START = [[0.04, 0.02], [0.96, 0.05], [0.9, 0.98], [0.06, 0.94], [0.5, 0.02]];
  let frames = [], area = {}, wall = {}, moving = true, last = 0;

  function measure() {
    area = { w: hero.clientWidth, h: hero.clientHeight };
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
    if (moving && !document.hidden && !dialog.open && window.scrollY < area.h) {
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
