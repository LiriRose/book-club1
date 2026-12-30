/* Draws the page and handles everything you click. */
(function () {
  const $ = (id) => document.getElementById(id);
  const PEOPLE = CONTENT.people;

  /* Small helpers: make an element, make a button */
  function el(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props || {});
    node.append(...children.filter(Boolean));
    return node;
  }
  function button(text, className, onclick) {
    return el("button", { type: "button", className, textContent: text, onclick });
  }

  let noticeTimer;
  function notice(text) {
    $("notice").textContent = text;
    $("notice").hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { $("notice").hidden = true; }, 7000);
  }

  /* ---------- Grades ---------- */
  const CATEGORIES = [
    { key: "fruity",   label: "פירותיות",    icon: "scissors" },
    { key: "literary", label: "יפה ספרותית", icon: "cloud" },
    { key: "easy",     label: "קל לקריאה",   icon: "flower" },
    { key: "final",    label: "דירוג סופי",  icon: "heart" }
  ];
  const HINT = "לחיצה על ציור נותנת ציון. לחיצה נוספת עליו נותנת חצי, ועוד אחת מוחקת.";
  const isRated = (v) => typeof v === "number";
  function gradeOf(list, itemId, person, key) {
    const row = Store.data[list].find((g) => g.id === itemId + "__" + person);
    return row ? row[key] : null;
  }

  /* Five drawings. If it's your own row, each one is a button. */
  function icons(icon, value, name, onPick) {
    const row = el("div", { className: "icons" });
    row.setAttribute("role", onPick ? "group" : "img");
    row.setAttribute("aria-label", name + ": " + (isRated(value) ? value + " מתוך 5" : "עוד אין דירוג"));
    for (let i = 0; i < 5; i++) {
      const cell = el(onPick ? "button" : "span", { className: "icon" }, el("img", { src: "images/" + icon + ".svg", alt: "" }));
      const part = Math.max(0, Math.min(1, (value || 0) - i));
      if (part > 0) {
        const full = el("img", { src: "images/" + icon + "-full.svg", alt: "" });
        /* Hebrew reads right to left, so halves fill from the right */
        full.style.clipPath = "inset(0 0 0 " + (1 - part) * 100 + "%)";
        cell.append(full);
      }
      if (onPick) {
        const n = i + 1;
        cell.type = "button";
        cell.dataset.focus = name + n;
        cell.setAttribute("aria-label", n + " מתוך 5");
        cell.onclick = () => onPick(value === n ? n - 0.5 : value === n - 0.5 ? null : n);
      }
      row.append(cell);
    }
    return row;
  }
  function gradeRows(list, itemId, key, icon, label) {
    return PEOPLE.map((p) => el("div", { className: "who" },
      el("span", { textContent: p.name }),
      icons(icon, gradeOf(list, itemId, p.id, key), label + " " + p.name,
        Store.user === p.id ? (v) => Store.save(list, itemId + "__" + p.id, { [key]: v }) : null)));
  }

  /* ---------- Forms ---------- */
  /* fields: { key, label, type, required, options, pair } */
  function openForm({ title, submit, fields, values, onSave, onDelete }) {
    const inputs = {}, form = el("form", { className: "sheet" });
    form.append(el("h2", { id: "form-title", textContent: title, tabIndex: -1, autofocus: true }));
    let pair = null;
    fields.forEach((f) => {
      const input = f.type === "select"
        ? el("select", {}, ...f.options.map(([value, text]) => el("option", { value, textContent: text })))
        : f.type === "long" ? el("textarea", { maxLength: 4000 })
        : el("input", { type: f.type || "text", maxLength: 200, autocomplete: "off" });
      input.required = !!f.required;
      const start = values[f.key];
      if (start !== undefined && start !== null) input.value = start;
      inputs[f.key] = input;
      const field = el("label", { className: "field" }, el("span", { textContent: f.label }), input);
      if (!f.pair) { pair = null; form.append(field); }
      else if (pair) pair.append(field);
      else { pair = el("div", { className: "pair" }, field); form.append(pair); }
    });
    const actions = el("div", { className: "actions stay" },
      el("button", { type: "submit", className: "button main", textContent: submit || "שמירה" }),
      button("ביטול", "quiet", () => $("form").close()));
    if (onDelete) {
      let sure = false;
      const del = button("מחיקה", "quiet", () => {
        if (!sure) { sure = true; del.textContent = "בטוחה? לחיצה נוספת מוחקת לתמיד"; return; }
        $("form").close();
        onDelete();
      });
      actions.append(del);
    }
    form.append(actions);
    form.onsubmit = (e) => {
      e.preventDefault();
      const out = {};
      for (const key in inputs) out[key] = inputs[key].value.trim();
      const blank = fields.find((f) => f.required && !out[f.key]);
      if (blank) { inputs[blank.key].focus(); return; }
      $("form").close();
      onSave(out);
    };
    $("form").replaceChildren(form);
    $("form").showModal();
  }

  /* ---------- Books ---------- */
  const STATUS = [["read", "קראנו"], ["reading", "קוראות עכשיו"], ["want", "רוצות לקרוא"]];
  const byDate = (a, b) => (a.created || 0) - (b.created || 0);
  const booksWith = (status) => Store.data.books.filter((b) => b.status === status).sort(byDate);
  const findBook = (id) => Store.data.books.find((b) => b.id === id);

  function bookForm(book, status) {
    openForm({
      title: book ? "עריכת ספר" : status === "want" ? "ספר שבא לנו לקרוא" : "ספר חדש",
      values: book || { status },
      fields: [
        { key: "title", label: "שם הספר", required: true },
        { key: "author", label: "מאת" },
        { key: "status", label: "איפה אנחנו איתו?", type: "select", options: STATUS },
        { key: "summary", label: "על מה הספר?", type: "long" },
        ...(book && book.status !== "want" ? [
          { key: "quote", label: "ציטוט", type: "long" },
          { key: "favorite", label: "הדמות האהובה" },
          { key: "again", label: "האם נקרא שוב?" }] : [])
      ],
      onSave: (v) => Store.save("books", book && book.id, book ? v : { ...v, by: Store.user, created: Date.now() }),
      onDelete: book && (() => {
        $("book").close();
        Store.data.grades.filter((g) => g.id.startsWith(book.id + "__")).forEach((g) => Store.remove("grades", g.id));
        Store.remove("books", book.id);
      })
    });
  }

  function cover(book, extra) {
    const face = el("button", { type: "button", className: "cover ornate", onclick: () => openBook(book.id) },
      el("span", {},
        el("span", { className: "name", textContent: book.title }),
        el("span", { className: "by", textContent: book.author || "" })));
    face.setAttribute("aria-haspopup", "dialog");
    const hint = button(extra || "תקציר ודירוגים", "open-hint", () => openBook(book.id));
    hint.tabIndex = -1;
    return el("li", {}, el("div", { className: "sway" }, face), hint);
  }

  function drawBooks() {
    const reading = booksWith("reading");
    $("shelf").replaceChildren(
      ...booksWith("read").map((b) => cover(b)),
      ...reading.map((b) => cover(b, "קוראות עכשיו")),
      reading.length ? "" : el("li", {}, el("div", { className: "cover empty" }, el("span", {},
        el("span", { className: "name", textContent: "?" }),
        el("span", { className: "by", textContent: "הספר הבא" })))));
    $("add-book").hidden = !Store.user;

    const want = booksWith("want");
    $("want").hidden = !want.length && !Store.user;
    $("add-want").hidden = !Store.user;
    $("want-list").replaceChildren(...(want.length ? want.map((b) => {
      const who = PEOPLE.find((p) => p.id === b.by);
      return el("li", {},
        button(b.title + (b.author ? ", " + b.author : ""), "title-button", () => openBook(b.id)),
        who ? el("span", { textContent: "הציעה: " + who.name }) : null);
    }) : [el("li", { className: "empty-line", textContent: "הרשימה עוד ריקה. איזה ספר בא לכן לקרוא?" })]));
  }

  /* ---------- Book page ---------- */
  let openId = null;
  function block(title, text, className) {
    return text ? el("div", { className: "block" },
      el("h3", { textContent: title }), el("p", { className: className || "", textContent: text })) : null;
  }
  function drawBookPage() {
    const book = findBook(openId);
    if (!book) { $("book").close(); return; }
    let scores = null;
    if (book.status !== "want") {
      const any = PEOPLE.some((p) => CATEGORIES.some((c) => isRated(gradeOf("grades", book.id, p.id, c.key))));
      scores = el("div", { className: "scores knot" },
        el("h3", { textContent: "הדירוגים שלנו" }),
        Store.user ? el("p", { className: "note", textContent: HINT })
          : any ? null : el("p", { className: "note", textContent: "עוד לא דירגנו את הספר הזה." }),
        ...CATEGORIES.map((c) => el("div", { className: "score" },
          el("h4", { textContent: c.label }),
          ...gradeRows("grades", book.id, c.key, c.icon, c.label))));
    }
    const move = { want: ["התחלנו לקרוא", "reading"], reading: ["סיימנו את הספר", "read"] }[book.status];
    const heading = el("h2", { id: "book-title", textContent: book.title, tabIndex: -1 });
    $("book-page").replaceChildren(...[
      button("חזרה למדף", "close text-button", () => $("book").close()),
      el("div", { className: "book-head" }, heading,
        book.author ? el("p", { textContent: book.author }) : null,
        book.details ? el("p", { textContent: book.details }) : null,
        el("img", { className: "rule", src: "images/rule.svg", alt: "" })),
      block("על מה הספר?", book.summary),
      scores,
      block("ציטוט", book.quote, "quote"),
      block("הדמות האהובה", book.favorite),
      block("האם נקרא שוב?", book.again),
      Store.user && book.status !== "want" ? el("div", { className: "actions" },
        button("הפגישות שהיו על הספר (" + pastOf(book.id).length + ")", "quiet", () => openList(book.id))) : null,
      Store.user ? el("div", { className: "actions" },
        move ? button(move[0], "button main", () => Store.save("books", book.id, { status: move[1] })) : null,
        button("עריכה", "button", () => bookForm(book))) : null
    ].filter(Boolean));
    return heading;
  }
  function openBook(id) {
    openId = id;
    const heading = drawBookPage();
    $("book").showModal();
    $("book").scrollTop = 0;
    heading.focus({ preventScroll: true });
  }

  /* ---------- Meetings (only after logging in) ---------- */
  const KINDS = [["first", "פגישה ראשונה"], ["mid", "באמצע הקריאה"], ["final", "פגישה אחרונה"]];
  const KIND_IMAGE = { first: "first-meeting", mid: "mid-reading", final: "final-meeting" };
  const startOf = (m) => new Date(m.date + "T" + (m.time || "23:59"));
  const isPast = (m) => startOf(m) < new Date();
  const byStart = (a, b) => startOf(a) - startOf(b);
  const findMeeting = (id) => Store.data.meetings.find((m) => m.id === id);
  const pastOf = (bookId) => Store.data.meetings.filter((m) => m.book === bookId && isPast(m)).sort(byStart).reverse();
  function niceDate(m) {
    const d = startOf(m), options = { weekday: "long", day: "numeric", month: "long" };
    if (d.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
    return new Intl.DateTimeFormat("he-IL", options).format(d) + (m.time ? ", " + m.time : "");
  }
  function kindImage(m, className) {
    const name = (KINDS.find((k) => k[0] === m.kind) || KINDS[0]);
    return el("img", { className: className || "", src: "images/lettering-" + KIND_IMAGE[name[0]] + ".svg", alt: name[1] });
  }

  function meetingForm(meeting, past, bookId) {
    const books = [...booksWith("reading"), ...booksWith("read").reverse(), ...booksWith("want")];
    if (!books.length) { notice("קודם מוסיפות ספר, ואז קובעות עליו פגישה."); return; }
    openForm({
      title: meeting ? "פרטי הפגישה" : past ? "פגישה שהייתה" : "קביעת פגישה",
      submit: meeting ? "שמירה" : "שמירה, ולדף הפגישה",
      values: meeting || { kind: "", book: bookId || books[0].id },
      fields: [
        { key: "kind", label: "איזו פגישה?", type: "select", options: [["", "בחירת סוג הפגישה"], ...KINDS], required: true },
        { key: "book", label: "על איזה ספר?", type: "select", options: books.map((b) => [b.id, b.title]), required: true },
        { key: "date", label: "תאריך", type: "date", required: true, pair: true },
        { key: "time", label: "שעה", type: "time", pair: true },
        { key: "place", label: "איפה?" },
        { key: "read", label: past ? "מה קראנו עד אז?" : "מה לקרוא עד אז?" }
      ],
      onSave: (v) => {
        const id = Store.save("meetings", meeting && meeting.id, v);
        if (!meeting) openSheet(id);
      },
      onDelete: meeting && (() => {
        clearTimeout(saveTimer); unsaved = {};
        $("sheet").close();
        Store.data.meetingGrades.filter((g) => g.id.startsWith(meeting.id + "__")).forEach((g) => Store.remove("meetingGrades", g.id));
        Store.remove("meetings", meeting.id);
      })
    });
  }

  /* The next meeting, on the main page */
  function drawMeetings() {
    const show = !!Store.user;
    $("next").hidden = $("nav-next").hidden = !show;
    if (!show) return;
    const coming = Store.data.meetings.filter((m) => !isPast(m)).sort(byStart);
    /* Past meetings are reached through their book, so point out any without one */
    const lost = Store.data.meetings.filter((m) => isPast(m) && !findBook(m.book));
    $("next").replaceChildren(...[
      el("h2", { textContent: "הפגישה הבאה" }),
      ...(coming.length ? coming.map((m) => {
        const book = findBook(m.book);
        const rows = [["הספר", book && book.title], ["מה לקרוא עד אז", m.read], ["איפה", m.place]].filter((r) => r[1]);
        return el("div", { className: "meeting" },
          kindImage(m),
          el("p", { className: "when", textContent: niceDate(m) }),
          rows.length ? el("dl", {}, ...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })])) : null,
          el("div", { className: "actions" },
            button("לדף הפגישה", "button main", () => openSheet(m.id)),
            button("תזכורת ביומן", "quiet", () => reminder(m))));
      }) : [el("div", { className: "meeting" }, el("p", { textContent: "עוד לא קבענו. מתי נפגשות?" }))]),
      el("div", { className: "actions" }, button("קביעת פגישה", coming.length ? "button" : "button main", () => meetingForm())),
      lost.length ? el("div", { className: "actions" }, ...lost.map((m) =>
        button("הפגישה ב" + niceDate(m) + " בלי ספר. לבחור לה ספר?", "quiet", () => meetingForm(m, true)))) : null
    ].filter(Boolean));
  }

  /* All past meetings of one book, opened from the book's page */
  let listBook = null;
  function drawList() {
    const book = findBook(listBook);
    if (!book || !Store.user) { $("meetings").close(); return; }
    const past = pastOf(book.id);
    $("meetings").replaceChildren(el("div", { className: "sheet-pad" },
      button("חזרה לספר", "close text-button", () => $("meetings").close()),
      el("h2", { id: "meetings-title", textContent: "הפגישות על " + book.title }),
      el("ul", { className: "past" }, ...(past.length ? past.map((m) => el("li", {},
        el("button", { type: "button", onclick: () => openSheet(m.id) },
          kindImage(m), el("span", { textContent: niceDate(m) }))))
        : [el("li", { className: "empty-line", textContent: "עוד אין פגישות. פגישה תופיע כאן אחרי שהיא מתקיימת." })])),
      el("div", { className: "actions" }, button("הוספת פגישה שהייתה", "button", () => meetingForm(null, true, book.id)))));
  }
  function openList(bookId) { listBook = bookId; drawList(); if (!$("meetings").open) $("meetings").showModal(); }

  /* ---------- The meeting's page: your template ----------
     Each of you fills in her own page. The answers are kept inside
     the meeting, under "liri" or "shiran". */
  const phone = matchMedia("(max-width: 699px)");
  let sheetStep = 0;      /* on a phone, which frame is showing */
  let sheetId = null, sheetPerson = null, sheetPage = 1, unsaved = {}, saveTimer;
  const other = (id) => PEOPLE.find((p) => p.id !== id);
  const mine = () => sheetPerson === Store.user;
  const answers = () => ({ ...((findMeeting(sheetId) || {})[sheetPerson] || {}), ...(mine() ? unsaved : {}) });

  function saveNow() {
    clearTimeout(saveTimer);
    if (!Object.keys(unsaved).length || !Store.user || !findMeeting(sheetId)) return;
    const values = unsaved;
    unsaved = {};
    Store.save("meetings", sheetId, { [Store.user]: values });
    const note = document.querySelector("#sheet .saved");
    if (note) note.textContent = "נשמר";
  }
  function write(key, value) {
    unsaved[key] = value;
    const note = document.querySelector("#sheet .saved");
    if (note) note.textContent = "שומרת...";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 900);
  }

  const grow = (box) => { box.style.height = "auto"; box.style.height = box.scrollHeight + "px"; };
  /* One question. lines > 1 gives lined paper */
  function ask(key, label, lines, start) {
    const value = answers()[key] !== undefined ? answers()[key] : start || "";
    const long = lines > 1;
    if (!mine()) {
      return el("div", { className: "ask" + (long ? " long" : "") }, el("span", { textContent: label }),
        el("p", { className: "written", textContent: value, style: long ? "min-height:" + (phone.matches ? Math.min(lines, 4) : lines) * 2 + "rem" : "" }));
    }
    const box = long ? el("textarea", { rows: phone.matches ? Math.min(lines, 4) : lines, maxLength: 4000, value }) : el("input", { type: "text", maxLength: 200, autocomplete: "off", value });
    box.oninput = () => { write(key, box.value); if (long) grow(box); };
    return el("label", { className: "ask" + (long ? " long" : "") }, el("span", { textContent: label }), box);
  }
  /* A row of drawings to grade with. where: this page, the meeting, or the book */
  function rate(label, icon, key, where) {
    const m = findMeeting(sheetId);
    const read = () => where === "page" ? answers()[key] : gradeOf(where, where === "grades" ? m.book : m.id, sheetPerson, key);
    const save = (v) => {
      if (where === "page") { Store.save("meetings", sheetId, { [Store.user]: { [key]: v } }); return; }
      Store.save(where, (where === "grades" ? m.book : m.id) + "__" + Store.user, { [key]: v });
    };
    const row = el("div", { className: "ask rate" }, el("span", { textContent: label }));
    row.redraw = () => { if (row.children[1]) row.children[1].remove(); row.append(icons(icon, read(), "sheet " + label, mine() ? save : null)); };
    row.redraw();
    return row;
  }

  /* The drawing in the scalloped frame. Saved as lines: "x,y,x,y;x,y" */
  function sketch() {
    const NS = "http://www.w3.org/2000/svg", W = 400, H = 513, LIMIT = 60000;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "ציור של הדמות");
    let strokes = (answers().drawing || "").split(";").filter(Boolean).map((s) => s.split(",").map(Number));
    const toPath = (s) => { let d = "M" + s[0] + " " + s[1]; for (let i = 2; i < s.length; i += 2) d += "L" + s[i] + " " + s[i + 1]; return s.length === 2 ? d + "h.1" : d; };
    const add = (s) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", toPath(s)); svg.append(p); return p; };
    strokes.forEach(add);
    const frame = el("div", { className: "portrait sketch" }, svg, el("img", { className: "edge", src: "images/frame-scallop.svg", alt: "" }));
    if (!mine()) return frame;

    const keep = () => write("drawing", strokes.map((s) => s.join(",")).join(";"));
    let now = null, path = null;
    const at = (e) => { const r = svg.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * H)]; };
    svg.classList.add("pen");
    svg.onpointerdown = (e) => {
      if (now || e.button) return;
      if (strokes.join().length > LIMIT) { notice("הציור מלא. אפשר למחוק קו ולהמשיך."); return; }
      svg.setPointerCapture(e.pointerId); now = at(e); path = add(now);
    };
    svg.onpointermove = (e) => {
      if (!now) return;
      const [x, y] = at(e), n = now.length;
      if (Math.hypot(x - now[n - 2], y - now[n - 1]) < 3) return;
      now.push(x, y); path.setAttribute("d", toPath(now));
    };
    svg.onpointerup = svg.onpointercancel = () => { if (!now) return; strokes.push(now); now = null; keep(); };
    return el("div", {}, frame, el("div", { className: "actions" },
      button("ביטול הקו האחרון", "quiet", () => { if (!strokes.length) return; strokes.pop(); svg.lastChild.remove(); keep(); }),
      button("ציור חדש", "quiet", () => { strokes = []; svg.replaceChildren(); keep(); })));
  }

  const three = () => el("div", { className: "box fmk" }, ask("fuck", "פאק:"), ask("marry", "מרי:"), ask("kill", "קיל:"));
  const reader = (name) => el("img", { className: "art " + name, src: "images/reader-" + name + ".svg", alt: "" });
  function layout(m) {
    if (m.kind === "final" && sheetPage === 2) {
      return [el("div", { className: "row two" },
        el("div", { className: "looks" },
          el("div", { className: "how" }, el("span", { textContent: "איך" }), ask("who", "שם הדמות"), el("span", { textContent: "נראת?" })),
          sketch(),
          rate("דירוג סופי:", "heart", "final", "grades"),
          el("img", { className: "rule", src: "images/rule.svg", alt: "" })),
        el("div", { className: "box deep oscar" }, el("h3", { textContent: "אוסקר" }),
          ask("oLoved", "הדמות האהובה:"), ask("oHated", "הדמות השנואה:"), ask("oChanged", "הדמות שהכי השתנתה:"),
          ask("oFriend", "דמות שהיינו רוצות להיות חברות:"), ask("oSurprise", "הדמות שהכי הפתיעה:"),
          ask("oReminds", "דמות שמזכירה לנו מישהו:"), ask("oFruity", "הדמות הכי פרוטי:"),
          el("div", { className: "own" }, ask("oOwnTitle", "אוסקר משלנו:"), ask("oOwn", "הולך אל:")),
          reader("sitting")))];
    }
    const top = {
      first: () => [ask("favorite", "דמות אהובה:"), rate("פירותיות:", "scissors", "fruity", "page")],
      mid: () => [ask("read", "מה קראנו?", 1, m.read), rate("דירוג כללי", "bow", "overall", "meetingGrades")],
      final: () => [rate("פירותיות", "scissors", "fruity", "grades"), rate("יפה ספרותית", "cloud", "literary", "grades"), rate("קל לקריאה", "flower", "easy", "grades")]
    }[m.kind]();
    const highlight = ask("highlight", "הייליט:", 6);
    const right = {
      first: () => [highlight, ask("thoughts", "עוד מחשבות:", 3), rate("דירוג כללי:", "bow", "overall", "meetingGrades")],
      mid: () => [highlight, ask("thoughts", "מחשבות חדשות:", 3)],
      final: () => [highlight, ask("thoughts", "עוד מחשבות:", 6)]
    }[m.kind]();
    const left = m.kind === "final"
      ? [ask("best", "הדבר הכי טוב בספר:", 3), ask("worst", "והכי גרוע:", 3), ask("again", "האם אקרא שוב?")]
      : [ask("quote", "ציטוט:", 5), ask("theory", "תאוריה להמשך:", 4)];
    return [
      el("div", { className: "row one" },
        el("div", { className: "box knot" }, ...top),
        m.kind === "mid" ? el("div", { className: "box fmk" }, ask("letter", "ל" + other(sheetPerson).name + ":", 6)) : three()),
      el("div", { className: "row two" },
        el("div", { className: "box fancy" }, reader("sitting"), ...right),
        el("div", { className: "box deep" }, ...left, reader("standing")))];
  }

  function drawSheet() {
    const m = findMeeting(sheetId);
    if (!m || !Store.user) { $("sheet").close(); return; }
    const book = findBook(m.book);
    const go = (change) => { saveNow(); change(); drawSheet(); $("sheet").scrollTop = 0; };
    const tab = (text, on, change) => {
      const b = button(text, "tab", () => go(change));
      b.setAttribute("aria-pressed", on);
      return b;
    };
    const pages = m.kind === "final" ? el("div", { className: "tabs" },
      tab("עמוד 1", sheetPage === 1, () => { sheetPage = 1; sheetStep = 0; }), tab("עמוד 2", sheetPage === 2, () => { sheetPage = 2; sheetStep = 0; })) : null;
    $("sheet").replaceChildren(el("div", { className: "sheet-pad" },
      el("div", { className: "sheet-bar" },
        button("סגירה", "text-button", () => $("sheet").close()),
        el("span", { className: "saved", textContent: mine() ? "נשמר לבד בזמן הכתיבה" : "רק " + other(Store.user).name + " יכולה לכתוב כאן" })),
      el("div", { className: "sheet-head" },
        el("img", { className: "head-vase", src: "images/vase.svg", alt: "" }),
        el("div", {},
          el("img", { className: "head-title", src: "images/lettering-book-club.svg", alt: "Book Club" }),
          kindImage(m, "head-kind"),
          sheetPage === 2 && m.kind === "final" ? el("img", { className: "head-page", src: "images/lettering-page-2.svg", alt: "page 2" }) : null),
        el("img", { className: "head-cat", src: "images/cat.svg", alt: "" })),
      el("h2", { id: "sheet-title", textContent: book ? book.title : "" }),
      el("p", { className: "sheet-when" }, niceDate(m) + (m.place ? ", " + m.place : "") + " ", button("עריכת הפרטים", "quiet", () => { saveNow(); meetingForm(findMeeting(sheetId), isPast(m)); })),
      el("div", { className: "sheet-tabs" },
        el("div", { className: "tabs" }, ...PEOPLE.map((p) => tab("הדף של " + p.name, sheetPerson === p.id, () => { sheetPerson = p.id; }))), pages),
      ...layout(m),
      m.kind === "final" && !phone.matches ? el("div", { className: "actions" },
        sheetPage === 1 ? button("לעמוד 2", "button main", () => go(() => { sheetPage = 2; })) : button("חזרה לעמוד 1", "button", () => go(() => { sheetPage = 1; }))) : null));
    drawnAs = signature(m);
    if (phone.matches) drawStep(m, go);
    document.querySelectorAll("#sheet textarea").forEach(grow);
  }
  /* On a phone: one frame at a time, with "next" and "back" at the bottom */
  function drawStep(m, go) {
    const frames = [...document.querySelectorAll("#sheet .row > *")], first = 4;
    sheetStep = Math.min(sheetStep, frames.length - 1);
    frames.forEach((f, i) => { f.hidden = i !== sheetStep; });
    $("sheet").firstChild.classList.toggle("later", sheetStep > 0);
    const final = m.kind === "final";
    const at = (sheetPage === 2 ? first : 0) + sheetStep, total = final ? first + 2 : frames.length;
    const move = (to) => go(() => {
      sheetPage = final && to >= first ? 2 : 1;
      sheetStep = sheetPage === 2 ? to - first : to;
    });
    const back = button("הקודם", "button", () => move(at - 1));
    back.style.visibility = at ? "" : "hidden";
    $("sheet").firstChild.append(el("div", { className: "steps" }, back,
      el("span", { textContent: at + 1 + " מתוך " + total }),
      at + 1 < total ? button("הבא", "button main", () => move(at + 1)) : button("סיום", "button main", () => $("sheet").close())));
  }
  phone.addEventListener("change", () => { if ($("sheet").open) { saveNow(); drawSheet(); } });
  let drawnAs = "";
  const signature = (m) => [m.kind, m.book, m.date, m.time, m.place, (findBook(m.book) || {}).title].join("|");
  function openSheet(id) {
    sheetId = id; sheetPerson = Store.user; sheetPage = 1; sheetStep = 0; unsaved = {};
    if (!findMeeting(id)) return;
    /* Shown before drawing, so the boxes can measure their text */
    if (!$("sheet").open) $("sheet").showModal();
    drawSheet();
    $("sheet").scrollTop = 0;
  }
  /* While you are writing, only the grades are redrawn, so your cursor stays put */
  function refreshSheet() {
    const m = findMeeting(sheetId);
    if (!m || !Store.user) { drawSheet(); return; }
    if (mine() && signature(m) === drawnAs) document.querySelectorAll("#sheet .rate").forEach((r) => r.redraw());
    else { const top = $("sheet").scrollTop; drawSheet(); $("sheet").scrollTop = top; }
  }
  $("sheet").addEventListener("close", saveNow);
  addEventListener("pagehide", saveNow);

  /* ---------- Calendar reminders ---------- */
  function reminder(m) {
    const book = findBook(m.book), kind = KINDS.find((k) => k[0] === m.kind) || KINDS[0];
    const title = "מועדון קריאה: " + kind[1], notes = [book && book.title, m.read && "לקרוא עד אז: " + m.read].filter(Boolean).join("\n");
    const two = (n) => String(n).padStart(2, "0");
    const day = (d) => d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate());
    const stamp = (d) => day(d) + "T" + two(d.getHours()) + two(d.getMinutes()) + "00";
    const start = startOf(m), end = new Date(start);
    if (m.time) end.setHours(end.getHours() + 2); else end.setDate(end.getDate() + 1);
    const span = m.time ? [stamp(start), stamp(end)] : [day(start), day(end)];
    const google = "https://calendar.google.com/calendar/render?" + new URLSearchParams({
      action: "TEMPLATE", text: title, dates: span.join("/"), details: notes, location: m.place || "", ctz: "Asia/Jerusalem" });

    /* A calendar file: the meeting, plus an evening reading reminder 3 days before */
    const safe = (t) => String(t || "").replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
    const utc = (d) => d.toISOString().replace(/[-:]|\.\d+/g, "");
    const event = (id, from, to, name, text, alarms) => ["BEGIN:VEVENT", "UID:" + m.id + id + "@book-club", "DTSTAMP:" + utc(new Date()), from, to,
      "SUMMARY:" + safe(name), "DESCRIPTION:" + safe(text), "LOCATION:" + safe(m.place),
      ...alarms.flatMap((a) => ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + safe(name), "TRIGGER:" + a, "END:VALARM"]), "END:VEVENT"];
    const reading = new Date(start); reading.setDate(reading.getDate() - 3); reading.setHours(20, 0, 0, 0);
    const readingEnd = new Date(reading); readingEnd.setMinutes(30);
    const file = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Book Club//HE",
      ...(m.time ? event("a", "DTSTART:" + utc(start), "DTEND:" + utc(end), title, notes, ["-P1D", "-PT2H"])
        : event("a", "DTSTART;VALUE=DATE:" + span[0], "DTEND;VALUE=DATE:" + span[1], title, notes, ["-PT4H"])),
      ...(m.read && reading > new Date() ? event("b", "DTSTART:" + utc(reading), "DTEND:" + utc(readingEnd), "לקרוא: " + m.read, notes, ["PT0M"]) : []),
      "END:VCALENDAR", ""].join("\r\n");
    const link = el("a", { className: "button", textContent: "יומן אייפון, או קובץ יומן", href: URL.createObjectURL(new Blob([file], { type: "text/calendar" })) });
    if (!/iPhone|iPad/.test(navigator.userAgent)) link.download = "book-club.ics";
    $("form").replaceChildren(el("div", { className: "sheet" },
      el("h2", { id: "form-title", textContent: "תזכורת ביומן" }),
      el("p", { textContent: "כל אחת מוסיפה ליומן שלה. אם משנים את הפגישה, צריך לעדכן גם ביומן." }),
      el("div", { className: "actions" },
        el("a", { className: "button", textContent: "יומן גוגל", href: google, target: "_blank", rel: "noopener" }), link,
        button("סגירה", "quiet", () => $("form").close()))));
    $("form").showModal();
  }

  /* ---------- Log in ---------- */
  function drawLogin() {
    const me = PEOPLE.find((p) => p.id === Store.user);
    $("login").hidden = Store.mode === "off";
    $("login").disabled = !Store.ready;
    $("login").textContent = !Store.ready ? "טוען..." : me ? me.name + ", יציאה" : "התחברות";
  }
  $("login").onclick = () => {
    if (Store.user) { saveNow(); Store.signOut(); return; }
    if (Store.mode !== "demo") { Store.signIn(); return; }
    $("form").replaceChildren(el("div", { className: "sheet" },
      el("h2", { id: "form-title", textContent: "מי את?" }),
      el("p", { textContent: "זה מצב ניסיון. מה שתוסיפי יישמר רק בדפדפן הזה." }),
      el("div", { className: "actions" },
        ...PEOPLE.map((p) => button(p.name, "button", () => { $("form").close(); Store.signIn(p.id); })),
        button("ביטול", "quiet", () => $("form").close()))));
    $("form").showModal();
  };
  $("add-book").onclick = () => bookForm(null, "read");
  $("add-want").onclick = () => bookForm(null, "want");
  Store.onProblem = (kind, email) => { if (kind === "load") giveUp(); notice({
    save: "השמירה לא הצליחה. בדקי את החיבור לאינטרנט ונסי שוב.",
    load: "לא הצלחנו לטעון את הנתונים. בדקי את החיבור ורענני את הדף.",
    login: "ההתחברות לא הצליחה. נסי לפתוח את האתר בכרום או בספארי, לא מתוך אפליקציה אחרת.",
    stranger: "החשבון " + email + " לא רשום במועדון. נסי חשבון אחר."
  }[kind]); };

  /* ---------- About us ---------- */
  const DRAWINGS = ["reader-sitting", "reader-standing"];
  PEOPLE.forEach((person, i) => {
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

  /* ---------- The loading cat ----------
     Stays for at least one swish, and never more than 8 seconds */
  let shownAt = performance.now(), hideTimer, gaveUp = false, limit = setTimeout(giveUp, 8000);
  function giveUp() { gaveUp = true; loading(false); }
  function loading(on) {
    const done = $("loading").classList.contains("done");
    if (on && !gaveUp) {
      clearTimeout(hideTimer); hideTimer = null;
      if (done) { shownAt = performance.now(); $("loading").classList.remove("done"); clearTimeout(limit); limit = setTimeout(giveUp, 8000); }
    } else if (!on && !done && !hideTimer) {
      clearTimeout(limit);
      hideTimer = setTimeout(() => { hideTimer = null; $("loading").classList.add("done"); }, Math.max(0, 1000 - (performance.now() - shownAt)));
    }
  }

  /* ---------- Redraw whenever something changes ---------- */
  Store.onChange = () => {
    const focus = document.activeElement && document.activeElement.dataset.focus;
    if (Store.ready) gaveUp = false;
    loading(Store.mode === "firebase" && !Store.ready);
    drawLogin(); drawBooks(); drawMeetings();
    if ($("book").open) { const top = $("book").scrollTop; drawBookPage(); $("book").scrollTop = top; }
    if ($("meetings").open) drawList();
    if ($("sheet").open) refreshSheet();
    if (focus) { const again = document.querySelector('[data-focus="' + CSS.escape(focus) + '"]'); if (again) again.focus({ preventScroll: true }); }
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveNow(); else Store.onChange(); });
  ["book", "meetings"].forEach((id) => $(id).addEventListener("mousedown", (e) => { if (e.target === $(id)) $(id).close(); }));
  Store.start();
})();
