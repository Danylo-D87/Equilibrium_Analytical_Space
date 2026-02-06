# 📊 Equilibrium — Crypto Trading Journal & Portfolio Analytics

[![Language: Ukrainian](https://img.shields.io/badge/docs-🇺🇦_Українська-blue)](README_UK.md)

**Equilibrium** is a professional-grade crypto trading journal with real-time portfolio analytics, benchmark comparison against BTC, and institutional-level risk metrics (Sharpe, Sortino, Beta, Alpha, CAPM, and more).

Built for crypto traders who want to track, analyze, and improve their trading performance with the same tools used by hedge funds and institutional portfolio managers.

---

## ✨ Features

### 📈 Portfolio Analytics Dashboard
- **14 professional metrics** — NAV, Sharpe Ratio, Sortino Ratio, Beta, Alpha, Information Ratio, Tracking Error, CAPM Expected Return, Max Drawdown, Win Rate, R-Multiple, and more
- **Real-time BTC benchmark** — automatic comparison with Bitcoin HODL strategy via Binance API
- **13 interactive charts** — Alpha Curve, Drawdown, Rolling Metrics, Daily Returns, NAV History, and more
- **Advanced filtering** — filter by date range, trade type (Futures/Spot), style (Scalp/Intraday/Swing), direction (Long/Short), and pair

### 📝 Trading Journal
- **Full trade management** — create, edit, delete trades with detailed fields
- **Trade screenshots** — attach before/after images to each trade
- **Drag & drop reordering** — organize trades visually
- **Trade notes** — add comments and analysis to each trade
- **Multi-pair support** — track trades across any crypto pair

### 💼 Portfolio Management
- **Multiple portfolios** — create and switch between different trading portfolios
- **Individual settings** — each portfolio has its own initial capital and trade history
- **Performance isolation** — metrics calculated independently per portfolio

### 🌍 Multi-Language Support
- **3 languages** — English, Ukrainian (Українська), Russian (Русский)
- **Full i18n** — all metric descriptions, chart labels, UI elements, and error messages are translated
- **Settings-driven** — change language in Settings → Profile

### 📸 Screenshot Export
- **One-click copy** — copy any metric card or chart as a high-resolution PNG image
- **Watermark** — optional nickname watermark on exported images
- **5x resolution** — crystal-clear screenshots for sharing on social media

### 🔄 Data Management
- **Full backup/restore** — export and import all trades, photos, portfolios, and settings as a ZIP file
- **Database clearing** — safely reset all data while preserving settings

---

## 🛠 Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Backend** | Python 3.12+, FastAPI 0.115, Pandas 2.2, NumPy 1.26, Pydantic 2.9 |
| **Frontend** | React 19, Vite 7.2 (Rolldown), Tailwind CSS 4, Recharts 3.x |
| **Market Data** | ccxt (Binance API), local cache `btc_cache.csv` |
| **Database** | SQLite (zero configuration) |
| **Timezone** | pytz (Europe/Kiev with DST support) |

---

## 🚀 Quick Start

See the full **[Setup Guide (EN)](SETUP.md)** | **[Інструкція запуску (UK)](SETUP_UK.md)**

```bash
# 1. Clone the repository
git clone https://github.com/your-username/equilibrium.git
cd equilibrium

# 2. Install backend dependencies
pip install -r requirements.txt

# 3. Install frontend dependencies
cd frontend
npm install
cd ..

# 4. Start the backend (terminal 1)
uvicorn backend.main:app --reload --port 8000

# 5. Start the frontend (terminal 2)
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

> **First steps:** Go to **Settings** (gear icon) → create a portfolio with your initial capital → start adding trades.

---

## 📖 Documentation

| Document | Description |
|----------|-------------|
| **[README.md](README.md)** | Project overview (this file) |
| **[SETUP.md](SETUP.md)** | Installation & launch instructions |
| **[CALCULATIONS.md](CALCULATIONS.md)** | All formulas, metrics, and calculation methodology |
| 🇺🇦 **[README_UK.md](README_UK.md)** | Огляд проекту (українською) |
| 🇺🇦 **[SETUP_UK.md](SETUP_UK.md)** | Інструкція встановлення та запуску |
| 🇺🇦 **[CALCULATIONS_UK.md](CALCULATIONS_UK.md)** | Формули, метрики та методологія розрахунків |

---

## 📊 Metrics Overview

| Metric | What It Measures |
|--------|-----------------|
| **NAV** | Net Asset Value — current portfolio value |
| **Portfolio Return** | Total return since inception (%) |
| **Excess Return (Alpha)** | Outperformance vs BTC HODL |
| **Sharpe Ratio** | Risk-adjusted return (total volatility) |
| **Sortino Ratio** | Risk-adjusted return (downside only) |
| **Beta (β)** | Sensitivity to BTC market movements |
| **Expected Return** | CAPM-based theoretical expected return |
| **Max Drawdown** | Largest peak-to-trough decline |
| **DD Outperformance** | Drawdown comparison vs BTC |
| **Information Ratio** | Alpha consistency relative to tracking error |
| **Tracking Error** | Volatility of excess returns vs BTC |
| **Win Rate** | Percentage of profitable trades |
| **R-Multiple** | Total profit in risk units |
| **High Watermark** | All-time high NAV |

> All formulas and detailed methodology → **[CALCULATIONS.md](CALCULATIONS.md)**

---

## 📂 Project Structure

```
equilibrium/
├── backend/                 # Python FastAPI server
│   ├── main.py              # API endpoints & trade CRUD
│   ├── models.py            # Pydantic models (Trade, Portfolio, Metrics)
│   ├── database.py          # SQLite operations
│   ├── portfolio_analyzer.py # All metric calculations
│   ├── btc_data_service.py  # BTC benchmark data (Binance API)
│   ├── timezone_utils.py    # Kyiv timezone utilities
│   └── export_import_service.py # Backup/restore
├── frontend/                # React SPA
│   ├── src/
│   │   ├── components/      # UI components
│   │   │   ├── dashboard/   # Metric cards, charts, modals
│   │   │   ├── layout/      # App layout
│   │   │   └── ui/          # Reusable UI primitives
│   │   ├── pages/           # Dashboard, Journal
│   │   ├── context/         # React context (settings, display mode)
│   │   ├── i18n/            # Translations (uk/en/ru)
│   │   └── services/        # API client (axios)
│   └── package.json
├── requirements.txt         # Python dependencies
├── CALCULATIONS.md          # Metrics & formulas documentation
├── SETUP.md                 # Installation guide
└── README.md                # This file
```

---

## 🔑 Key Design Decisions

- **Crypto-adapted annualization**: All ratios use $\sqrt{365}$ instead of $\sqrt{252}$ because crypto markets operate 24/7/365
- **Daily equity curve**: Even days without trades are included (zero P&L) for correct volatility and benchmark alignment
- **Kyiv timezone**: All timestamps standardized to Europe/Kiev (UTC+2/+3 with DST)
- **Risk-Free Rate**: 4% annual (US Treasury), converted to daily rate via division by 365
- **BTC benchmark**: Fetched from Binance, cached locally to minimize API calls

---

## 📄 License

This project is for personal/educational use.

---

**Version:** 3.0  
**Last updated:** February 2026

