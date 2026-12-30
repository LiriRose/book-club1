/* ============================================================
   This is the only file you need to edit to update the site.
   Keep the quotes " " and the commas , where they are.
   To write a " inside Hebrew text, use ״ instead.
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

  /* ---------- The next book ----------
     Write its name when you choose one. */
  nextBook: "",

  /* ---------- Books you've read ----------
     To add a book: copy everything from { to }, paste it after the
     comma, and change the text.

     Ratings go from 0 to 5, and halves work too (3.5).
     null means "not rated yet".
       fruity   = פירותיות       (scissors)
       literary = יפה ספרותית    (clouds)
       easy     = קל לקריאה      (flowers)
       final    = דירוג סופי     (hearts)

     cover, quote, favorite and again are optional.
     Anything left as "" is simply not shown. */
  books: [
    {
      title: "תמרה משקרת",
      author: "נטע רוט",
      details: "הוצאת כתר, 2026",
      cover: "",
      summary: "תמרה בת 23, והיא משקרת כמעט לכולם. גם לדניאל, בן הזוג שלה, שלא יודע מה היא באמת חושבת עליו. כשהיא מקבלת הודעה שאימא שלה מתה, היא ממשיכה להסתיר את האמת גם בהלוויה ובשבעה. רומן ביכורים מצחיק וכואב, שמסופר מהראש של תמרה, על טראומה ועל מה שמתחבא מאחורי המסכה.",
      ratings: {
        liri:   { fruity: null, literary: null, easy: null, final: null },
        shiran: { fruity: null, literary: null, easy: null, final: null }
      },
      quote: "",
      favorite: "",
      again: ""
    },
  ]
};
