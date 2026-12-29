# עורך הרילס של דין

אפליקציית דפדפן (Chrome במחשב), בלי שרת בשלב 1. מייצרת רילס 1080×1920 לאינסטגרם וטיקטוק.

## כללי עבודה
- כל עדכון מעלה את מספר הגרסה, בשם הקובץ (`reels-editor-vN.html`), בתגית שבאפליקציה וב-`<title>`.
- עותק של כל גרסה נשמר ב-`versions/`.
- כל מיזוג מעדכן גם את `index.html` (עותק זהה של `reels-editor-vN.html`) וגם את `VERSION` ב-`sw.js`. אם המספרים שונים, האופליין לא מתעדכן.
- ספרייה חדשה או מוחלפת: תיקייה עם מספר גרסה ב-`lib/`, קובץ רישיון, ועדכון `LIB_FILES` ב-`sw.js`. לא לטעון כלום מהרשת.
- בכל עדכון: לתת קישור תצוגה מקדימה של raw.githack לענף.
- לפני דיווח: לבדוק בגודל טלפון ומחשב, בשתי ערכות הצבע.
- כל עדכון מפרט את ההחלטות שהתקבלו בלי לשאול.
- לפני כל שירות בתשלום, מפתח API או פריסה: לשאול את דין.
- Whisper / Modal (שלב 2): רק אחרי אישור של דין.

## מבנה
- `reels-editor-vN.html`: כל האפליקציה בקובץ אחד. הספריות והפונט נטענים מ-`lib/`.
- `index.html`: הדף הראשי ב-GitHub Pages. `sw.js`: אופליין. `manifest.webmanifest`, `icon-*.png`, `.nojekyll`: קובצי האתר.
- `SPEC.md`: איך האפליקציה עובדת והחלטות שהתקבלו. לעדכן בכל סבב.
- `CHANGELOG.md`: מה השתנה בכל גרסה.
- `versions/`: עותקים של כל הגרסאות.

## Testing
- Run the tests for what you changed, once. Run the full suite once at the end.
- Don't benchmark, compare old and new, or re-run passing tests unless I ask.
- Do what I asked. If you notice other work worth doing, list it at the end and leave it alone.
- For a bug that's hard to reproduce, or a risky change like a migration, check as much as you need to.
- ffmpeg.wasm לא נטען כשהעמוד נפתח כ-file://. בודקים דרך http (שרת מקומי).
- `window.REELS_CDN` לפני טעינת העמוד מחליף את `lib/` בשרת אחר עם מבנה של npm.
- אופליין בודקים ב-https מקומי עם תעודה: ה-service worker לא נרשם ב-http.

## איך מוסיפים אנימציה לכותרת
- מוסיפים פריט אחד לרשימה `TITLE_ANIMS` בקובץ האפליקציה. לא משנים שום קוד אחר.
- פריט: `{ id, name, sec, state: (p, from, to) => ({ x, y, m }) }`. `p` מתקדם מ-0 ל-1 במשך `sec` שניות, אחרי ההשהיה. `from` = המקום של הכותרת בהשהיה, `to` = מרכז המלבן בתיבה.
- `x`,`y` = מרכז הכותרת. `m` = 0 מראה גדול, 1 מראה שבתיבה. אפשר גם `scale`, `alpha`, `rot`. ב-`p=1` צריך להגיע ל-`to` עם `m: 1`.
- רק חישוב לפי `p`: בלי `Date`, בלי `performance.now` ובלי CSS, כדי שהתצוגה המקדימה והייצוא יהיו זהים.
- השם נשמר ב-`S.titleAnim` (ברירת מחדל `fly`). הכפתור בהגדרות נוצר לבד מהרשימה.
