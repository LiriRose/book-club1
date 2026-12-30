/* ============================================================
   Names, photos and the first book.
   Everything else (books, grades, meetings) is added on the site
   itself after logging in, not here.
   Keep the quotes " " and the commas , where they are.
   ============================================================ */

const CONTENT = {

  /* ---------- About us ----------
     Put your photos in the images folder and write the file name here.
     Example: photo: "images/liri.jpg"
     While photo is empty, a drawing from your template is shown. */
  people: [
    { id: "liri",   name: "לירי",  photo: "", about: "" },
    { id: "shiran", name: "שירן",  photo: "", about: "" }
  ],

  /* ---------- Starting book ----------
     Copied into the database once, the first time one of you logs in.
     After that, edit books on the site. */
  books: [
    {
      id: "tamara",
      status: "read",
      title: "תמרה משקרת",
      author: "נטע רוט",
      details: "הוצאת כתר, 2026",
      summary: "תמרה בת 23, והיא משקרת כמעט לכולם. גם לדניאל, בן הזוג שלה, שלא יודע מה היא באמת חושבת עליו. כשהיא מקבלת הודעה שאימא שלה מתה, היא ממשיכה להסתיר את האמת גם בהלוויה ובשבעה. רומן ביכורים מצחיק וכואב, שמסופר מהראש של תמרה, על טראומה ועל מה שמתחבא מאחורי המסכה.",
      quote: "",
      favorite: "",
      again: ""
    },
  ]
};
