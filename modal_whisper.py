"""
תמלול עברית לכתוביות של עורך הרילס — נקודת קצה ב-Modal. הקוד הזה לא נפרס אוטומטית: דין מפעיל אותו בעצמו.

פריסה (פעם אחת, אחרי שדין החליט להשתמש ב-Modal; יש מכסת קרדיט חינמית חודשית, מעבר לה זה בתשלום):
    pip install modal
    modal setup
    modal secret create dean-whisper TOKEN=<מחרוזת-סודית-שתבחר>
    modal deploy modal_whisper.py
בסוף הפקודה מודפסת כתובת (https://…modal.run). מדביקים אותה בעורך: כתוביות ← חיבור לשרת התמלול.
את אותה מחרוזת סודית מדביקים בשדה "מפתח גישה".

חוזה: POST, גוף = קובץ WAV (16kHz מונו). כותרת Authorization: Bearer <TOKEN>.
תשובה: {"words": [{"w": "שלום", "s": 0.52, "e": 0.91}, ...]}  (זמנים בשניות מתחילת הקובץ)

הערה: לא נבדק מול Modal אמיתי (העורך נבדק מול שרת דמה). מודל עברי ייעודי (למשל של ivrit-ai בפורמט CTranslate2)
עשוי לתת תוצאה טובה יותר מ-large-v3; מחליפים בקבוע MODEL אחרי שבודקים שהוא קיים וטוען.
"""
import os
import tempfile

import modal

MODEL = "large-v3"
GPU = "T4"

app = modal.App("dean-reels-whisper")


def _download_model():
    from faster_whisper import WhisperModel

    WhisperModel(MODEL, device="cpu", compute_type="int8")   # מוריד את המשקלים לתוך התמונה


image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")
    .pip_install("faster-whisper==1.1.0", "fastapi[standard]")
    .run_function(_download_model)
)


@app.cls(image=image, gpu=GPU, secrets=[modal.Secret.from_name("dean-whisper")], scaledown_window=120, timeout=600)
class Whisper:
    @modal.enter()
    def load(self):
        from faster_whisper import WhisperModel

        self.model = WhisperModel(MODEL, device="cuda", compute_type="float16")

    @modal.asgi_app()
    def web(self):
        from fastapi import FastAPI, HTTPException, Request
        from fastapi.middleware.cors import CORSMiddleware

        api = FastAPI()
        # הדפדפן שולח בקשת OPTIONS לפני ה-POST, לכן צריך CORS
        api.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

        @api.post("/")
        async def transcribe(request: Request):
            token = os.environ.get("TOKEN", "")
            if token and request.headers.get("authorization", "") != f"Bearer {token}":
                raise HTTPException(status_code=401, detail="bad token")
            data = await request.body()
            if len(data) < 1000:
                raise HTTPException(status_code=400, detail="empty audio")
            with tempfile.NamedTemporaryFile(suffix=".wav") as f:
                f.write(data)
                f.flush()
                segments, _ = self.model.transcribe(
                    f.name, language="he", word_timestamps=True, vad_filter=True, beam_size=5
                )
                words = [
                    {"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)}
                    for seg in segments
                    for w in (seg.words or [])
                    if w.word.strip()
                ]
            return {"words": words}

        return api
