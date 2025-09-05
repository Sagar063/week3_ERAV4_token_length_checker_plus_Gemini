# Token Length Checker — Plus (Flask + Gemini)

A lightweight Flask app for text analysis **and** LLM assist.

It computes token/word stats (unique words, top words chart, word cloud, reading time, etc.) and integrates **Google Gemini** for:
- **Summary** (3 bullets + TL;DR)
- **Simplify** (grade‑8 rewrite)
- **Keywords** + **Hashtags** (structured)
- **Quiz** (MCQs with interactive UI + scoring)
- **≤Tokens** (rewrite under N tokens)

> UI details: Gemini JSON is **hidden by default** with a toggle.  
> Cards show Summary / Simplified / Keywords / Hashtags / ≤Tokens.  
> Quiz appears as radio‑button questions with **Submit** + **Reset** + score.

---

## Features

### Core analysis
- Word / char / sentence / paragraph counts
- Average word length
- Unique words
- Top‑words frequency (chart)
- Word cloud
- Stopword toggle
- Export stats as **JSON** or **CSV**

### Gemini tools
- `/gemini` endpoint (POST) powered by **google‑genai**
- Frontend **Gemini tools** card to pick tasks and render results
- **Interactive quiz** (no raw quiz text shown)
- **Copy JSON** / **Download JSON**
- JSON toggle (**Show/Hide raw JSON**)

---

## Project structure

```
.
├── app.py                       # Flask app + /api/* + /gemini
├── requirements.txt
├── templates/
│   └── index.html               # Single‑page UI (Flask render_template)
└── static/
    ├── app.js                   # Original app logic (unchanged)
    ├── styles.css               # Styles (includes small chips/quiz styles)
    └── gemini_addons.js         # Add‑on that renders Gemini cards + quiz UI
```

**Important:** 
All Gemini UI polish (cards, quiz, JSON toggle) lives in `static/gemini_addons.js`.

---

## Local setup

```bash
# 1) Create & activate venv
python -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows PowerShell:
# .\.venv\Scripts\Activate.ps1

# 2) Install deps
pip install -r requirements.txt

# 3) Set your Gemini API key (do NOT commit this)
# macOS/Linux:
export GOOGLE_API_KEY="YOUR_KEY"
# Windows PowerShell:
# $env:GOOGLE_API_KEY="YOUR_KEY"

# 4) Run the app
python app.py
# App serves on http://127.0.0.1:5000
```

Open `http://127.0.0.1:5000`, paste text, click **Analyze via API** for stats, and use the **Gemini tools** card for LLM features.

---

## Environment variables

- `GOOGLE_API_KEY` (**required**) – Gemini API key.
- `GEMINI_API_KEY` (optional alias) – also accepted by the app.
- `GEMINI_MODEL` (optional) – default `gemini-2.5-flash`.
- `GEMINI_FALLBACKS` (optional) – e.g. `gemini-1.5-flash,gemini-1.5-flash-8b`.

> If you enabled the optional retry/fallback patch in `app.py`, the app will try `GEMINI_MODEL` then fall back to models in `GEMINI_FALLBACKS` when the primary model is overloaded.

---

## API quick reference

### `POST /api/count`
```json
{ "text": "your text here" }
```
→ `{ "count": <int>, "tokens": [ ... ] }`

### `POST /api/stats`
```json
{ "text": "your text here", "remove_stopwords": true }
```
→ full stats JSON (word/char/sentences/unique/top5/etc.)

### `POST /api/export`
```json
{ "text": "your text here", "remove_stopwords": false, "format": "csv" }
```
→ downloads `stats.csv` or `stats.json`

### `POST /gemini`
```json
{
  "text": "your text here",
  "tasks": ["summary","simplify","keywords","quiz","retokenize"],
  "maxTokens": 120
}
```
→ JSON with whichever tasks you requested (frontend renders cards + quiz)

---

## Deploy to AWS EC2 (Ubuntu, Gunicorn + Nginx)

1. Launch EC2 Instance
- Choose **Ubuntu 22.04 LTS** (Free Tier eligible).
- Configure security group → add **Custom TCP rule for port 5000** (0.0.0.0/0 for demo).
- Launch and connect using **EC2 Instance Connect** (no PEM file needed).

2. Install dependencies on the instance
```bash
# Update packages
sudo apt-get update -y

# Install Python, venv, pip, and git
sudo apt-get install -y python3 python3-venv python3-pip git
```

3. Clone the repository
```bash
cd ~
git clone https://github.com/Sagar063/week3_ERAV4_token_length_checker_plus_Gemini.git 
cd week2_ERAV4_token_length_checker
```

4. Create virtual environment & install requirements
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

5. Run the app
```bash
python app.py
```
Now open in browser:
```
http://<your-public-ip>:5000
```

6. Run in background (for demo)
```bash
nohup python app.py > app.log 2>&1 &
```

Or using gunicorn (better for production):
```bash
pip install gunicorn
nohup gunicorn -b 0.0.0.0:5000 app:app > gunicorn.log 2>&1 &
```

7. Stop/Terminate after demo
- Use `pkill -f "python app.py"` or `pkill -f gunicorn` to stop the process.
- Terminate the EC2 instance from AWS Console to avoid charges.




## Troubleshooting

- **Gemini error / HTML in output**: If the model is overloaded (503), the app can return JSON with `errors` or fall back (if enabled).  
  The frontend will not crash—non‑JSON is shown as a friendly message.
- **No response when clicking buttons**:
  - **Hard refresh** (Ctrl+F5 / Cmd+Shift+R) to bust cached `/static` files.
  - Open **DevTools → Console** for errors; check Flask logs for `POST` lines.
- **Key issues (401/403)**: Ensure `GOOGLE_API_KEY` is set in the same shell that runs `python app.py`.
- **EC2**: Check `sudo systemctl status tokenchecker` and Nginx logs `sudo journalctl -u nginx -n 200`.

---

## Notes

- Gemini UI polish lives in `static/gemini_addons.js` to avoid handler conflicts and caching issues.  
- Do **not** commit real API keys. Consider adding a `.env.example` and reading env vars securely.
