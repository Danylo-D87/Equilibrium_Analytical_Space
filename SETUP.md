# 🚀 Setup Guide — Equilibrium

[![Українська версія](https://img.shields.io/badge/🇺🇦-Українська_версія-blue)](SETUP_UK.md)

Step-by-step instructions for installing and running the Equilibrium trading journal.

---

## 📋 Prerequisites

Before you begin, make sure you have the following installed:

| Software | Version | Download |
|----------|---------|----------|
| **Python** | 3.12 or higher | [python.org](https://www.python.org/downloads/) |
| **Node.js** | 18 or higher | [nodejs.org](https://nodejs.org/) |
| **npm** | 9 or higher | Comes with Node.js |
| **Git** | Any recent | [git-scm.com](https://git-scm.com/) |

> **Tip:** To check your versions, run: `python --version`, `node --version`, `npm --version`

---

## 📥 Step 1: Clone the Repository

```bash
git clone https://github.com/Danylo-D87/Equilibrium_Analytical_Space.git
cd Equilibrium_Analytical_Space
```

---

## 🐍 Step 2: Install Backend Dependencies

```bash
pip install -r requirements.txt
```

This installs: FastAPI, uvicorn, pandas, numpy, pydantic, ccxt (Binance data), pytz, and other dependencies.

> **Optional:** Use a virtual environment:
> ```bash
> python -m venv venv
> # Windows:
> venv\Scripts\activate
> # macOS/Linux:
> source venv/bin/activate
> pip install -r requirements.txt
> ```

---

## 📦 Step 3: Install Frontend Dependencies

```bash
cd frontend
npm install
cd ..
```

---

## ▶️ Step 4: Start the Backend

Open a terminal and run:

```bash
uvicorn backend.main:app --reload --port 8000
```

You should see:
```
INFO:     Uvicorn running on http://127.0.0.1:8000
INFO:     Started reloader process
```

> **Troubleshooting:** If port 8000 is occupied:
> ```bash
> # Windows PowerShell:
> netstat -ano | Select-String ":8000.*LISTEN"
> # Kill the process using the PID from the output:
> Stop-Process -Id <PID> -Force
> ```

---

## ▶️ Step 5: Start the Frontend

Open a **second terminal** and run:

```bash
cd frontend
npm run dev
```

You should see:
```
  VITE vX.X.X  ready in XXX ms

  ➜  Local:   http://localhost:5173/
```

---

## 🌐 Step 6: Open in Browser

Navigate to **http://localhost:5173** in your browser.

You'll see the Equilibrium dashboard. Initially it will be empty — you need to create a portfolio first.

---

## ⚙️ Step 7: Initial Setup

### 7.1 Create a Portfolio

1. Click the **⚙️ gear icon** (Settings) in the bottom-left sidebar
2. Go to the **Portfolios** tab
3. Click **"Create new portfolio"**
4. Fill in:
   - **Portfolio name** — e.g. "My BTC Portfolio"
   - **Initial capital ($)** — your starting balance (e.g. 100000)
   - **Description** (optional) — any notes
5. Click **"Create"**

> ⚠️ **Important:** You must create at least one portfolio before adding trades. Trades are linked to the active portfolio.

### 7.2 Change Language

1. Click the **⚙️ gear icon** (Settings)
2. Go to the **Profile** tab
3. In the **"Interface Language"** section, select your preferred language:
   - 🇬🇧 **English**
   - 🇺🇦 **Українська** (Ukrainian)
   - 🇷🇺 **Русский** (Russian)
4. The interface language changes immediately — no restart needed

### 7.3 Set Your Nickname (Optional)

1. In Settings → Profile, enter your **Nickname**
2. Click **"Save"**
3. Your nickname will appear as a watermark when you export metric cards or charts as images

---

## 📝 Step 8: Start Trading

### Adding a Trade

1. Go to the **Journal** page (book icon in the sidebar)
2. Click the **"+ New Trade"** button
3. Fill in the trade details:
   - **Pair** — e.g. BTCUSDT
   - **Direction** — Long or Short
   - **Type** — Futures or Spot
   - **Style** — Scalp, Intraday, or Swing
   - **Entry/Exit prices**
   - **Profit/Loss** amount
   - **Date**
   - **Notes** (optional)
   - **Screenshots** (optional) — drag & drop or click to upload
4. Click **"Save"**

### Viewing Analytics

Once you have trades, go to the **Dashboard** page (chart icon in the sidebar):
- All 14 metrics will be calculated automatically
- Click any metric card to see its detailed chart
- Click the **ℹ️** icon on metric cards to read what each metric means
- Use the **filter sidebar** on the left to filter by date range, type, style, direction, or pair

---

## 🔄 Backup & Restore

### Export (Backup)

1. Settings → **Data** tab
2. Click **"Export configuration"**
3. A ZIP file will be downloaded containing all trades, photos, portfolios, and profile settings

### Import (Restore)

1. Settings → **Data** tab
2. Click **"Import configuration"**
3. Select your previously exported ZIP file
4. All data will be restored

---

## 🛑 Stopping the Application

1. In the **backend terminal**: press `Ctrl+C`
2. In the **frontend terminal**: press `Ctrl+C`

---

## ❓ FAQ

**Q: Why is the dashboard empty?**  
A: You need to create a portfolio first (Settings → Portfolios → Create), then add at least one trade.

**Q: Where is the database stored?**  
A: The SQLite database is at `backend/trading_journal.db`. It's created automatically on first run.

**Q: How does BTC benchmark data work?**  
A: BTC prices are fetched from Binance and cached in `btc_cache.csv`. The first load may take a few seconds. No API key is needed.

**Q: Can I change the initial capital after creating a portfolio?**  
A: Yes. Go to Settings → Portfolios, click the edit icon on your portfolio, and update the initial capital.

**Q: What happens if the backend is not running?**  
A: The frontend will show loading states but won't display any data. Make sure the backend is running on port 8000.

---

## 📖 Next Steps

- **[README.md](README.md)** — Full project overview and features
- **[CALCULATIONS.md](CALCULATIONS.md)** — Detailed formulas and metric methodology

---

**Version:** 3.0  
**Last updated:** February 2026
