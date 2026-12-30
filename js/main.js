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
  function openForm({ title, fields, values, onSave, onDelete }) {
    const inputs = {}, form = el("form", { className: "sheet" });
    form.append(el("h2", { id: "form-title", textContent: title }));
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
    const actions = el("div", { className: "actions" },
      el("button", { type: "submit", className: "button main", textContent: "שמירה" }),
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
  function niceDate(m) {
    const d = startOf(m), options = { weekday: "long", day: "numeric", month: "long" };
    if (d.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
    return new Intl.DateTimeFormat("he-IL", options).format(d) + (m.time ? ", " + m.time : "");
  }
  function kindImage(m, className) {
    const name = (KINDS.find((k) => k[0] === m.kind) || KINDS[0]);
    return el("img", { className: className || "", src: "images/lettering-" + KIND_IMAGE[name[0]] + ".svg", alt: name[1] });
  }
  function meetingForm(meeting, past) {
    const books = [...booksWith("reading"), ...booksWith("read").reverse(), ...booksWith("want")];
    openForm({
      title: meeting ? "עריכת פגישה" : past ? "פגישה שהייתה" : "הפגישה הבאה",
      values: meeting || { kind: "first", book: books[0] ? books[0].id : "" },
      fields: [
        { key: "book", label: "על איזה ספר?", type: "select", options: [...books.map((b) => [b.id, b.title]), ["", "עוד לא החלטנו"]] },
        { key: "kind", label: "איזו פגישה?", type: "select", options: KINDS },
        { key: "date", label: "תאריך", type: "date", required: true, pair: true },
        { key: "time", label: "שעה", type: "time", pair: true },
        { key: "place", label: "איפה?" },
        { key: "read", label: past ? "מה קראנו עד אז?" : "מה לקרוא עד אז?" },
      ],
      onSave: (v) => Store.save("meetings", meeting && meeting.id, v),
      onDelete: meeting && (() => {
        Store.data.meetingGrades.filter((g) => g.id.startsWith(meeting.id + "__")).forEach((g) => Store.remove("meetingGrades", g.id));
        Store.remove("meetings", meeting.id);
      })
    });
  }
  function details(m) {
    const book = findBook(m.book);
    const rows = [["הספר", book && book.title], ["מה לקרוא עד אז", m.read], ["איפה", m.place]].filter((r) => r[1]);
    return rows.length ? el("dl", {}, ...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })])) : null;
  }
  function drawMeetings() {
    const show = !!Store.user;
    $("next").hidden = $("history").hidden = $("nav-next").hidden = !show;
    if (!show) return;
    const now = new Date();
    const sorted = [...Store.data.meetings].sort((a, b) => startOf(a) - startOf(b));
    const coming = sorted.filter((m) => startOf(m) >= now), past = sorted.filter((m) => startOf(m) < now).reverse();

    $("next").replaceChildren(
      el("h2", { textContent: "הפגישה הבאה" }),
      ...(coming.length ? coming.map((m) => el("div", { className: "meeting" },
        kindImage(m),
        el("p", { className: "when", textContent: niceDate(m) }),
        details(m),
        el("div", { className: "actions" }, button("עריכה", "quiet", () => meetingForm(m)))))
        : [el("div", { className: "meeting" }, el("p", { textContent: "עוד לא קבענו. מתי נפגשות?" }))]),
      el("div", { className: "actions" }, button("קביעת פגישה", coming.length ? "button" : "button main", () => meetingForm())));

    $("past").replaceChildren(...(past.length ? past.map((m) => {
      const book = findBook(m.book);
      return el("li", {},
        kindImage(m, "kind"),
        el("h3", { textContent: niceDate(m) }),
        book ? el("p", { textContent: book.title }) : null,
        m.read ? el("p", { textContent: "קראנו: " + m.read }) : null,
        m.place ? el("p", { textContent: "איפה: " + m.place }) : null,
        ...gradeRows("meetingGrades", m.id, "overall", "bow", "דירוג כללי " + m.id),
        button("עריכה", "quiet", () => meetingForm(m, true)));
    }) : [el("li", { textContent: "עוד אין פגישות. פגישה עוברת לכאן אחרי שהיא מתקיימת." })]));
  }

  /* ---------- Log in ---------- */
  function drawLogin() {
    const me = PEOPLE.find((p) => p.id === Store.user);
    $("login").hidden = Store.mode === "off" || !Store.ready;
    $("login").textContent = me ? me.name + ", יציאה" : "התחברות";
  }
  $("login").onclick = () => {
    if (Store.user) { Store.signOut(); return; }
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
  $("add-past").onclick = () => meetingForm(null, true);
  Store.onProblem = (kind, email) => notice({
    save: "השמירה לא הצליחה. בדקי את החיבור לאינטרנט ונסי שוב.",
    load: "לא הצלחנו לטעון את הנתונים. בדקי את החיבור ורענני את הדף.",
    login: "ההתחברות לא הצליחה. נסי לפתוח את האתר בכרום או בספארי, לא מתוך אפליקציה אחרת.",
    stranger: "החשבון " + email + " לא רשום במועדון. נסי חשבון אחר."
  }[kind]);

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

  /* ---------- Redraw whenever something changes ---------- */
  Store.onChange = () => {
    const focus = document.activeElement && document.activeElement.dataset.focus;
    drawLogin(); drawBooks(); drawMeetings();
    if ($("book").open) { const top = $("book").scrollTop; drawBookPage(); $("book").scrollTop = top; }
    if (focus) { const again = document.querySelector('[data-focus="' + CSS.escape(focus) + '"]'); if (again) again.focus({ preventScroll: true }); }
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) Store.onChange(); });
  ["book", "form"].forEach((id) => $(id).addEventListener("mousedown", (e) => { if (id === "book" && e.target === $(id)) $(id).close(); }));
  Store.start();
})();
