# 📊 Equilibrium — Calculations & Methodology

[![Українська версія](https://img.shields.io/badge/🇺🇦-Українська_версія-blue)](CALCULATIONS_UK.md)

Complete documentation of the trading journal analytics system with professional crypto portfolio performance analysis.

> **Important:** The system is adapted for the cryptocurrency market (operating 24/7/365). The Risk-Free Rate is converted to a daily rate by **dividing by 365**, and metric results are **annualized** using the $\sqrt{365}$ multiplier for correct annual volatility representation.

---

## 📑 Table of Contents

### Part I: Architecture & Core Concepts
1. [Calculation Architecture](#calculation-architecture)
2. [Tech Stack](#tech-stack)
3. [Timezone Management](#timezone-management)
4. [API Endpoints](#api-endpoints)

### Part II: Portfolio Metrics
5. [Core NAV Metrics](#core-nav-metrics)
   - [Net Asset Value (NAV)](#1-net-asset-value-nav)
   - [Portfolio Return](#2-portfolio-return-)
   - [High Watermark](#3-high-watermark-hwm)
   - [Total Profit (Realized P&L)](#4-total-profit-realized-pl)
6. [Benchmark & Excess Return](#benchmark--excess-return)
   - [Benchmark Performance (BTC)](#5-benchmark-performance-btc)
   - [Excess Return (Alpha)](#6-excess-return-alpha-α)
7. [Drawdown Metrics](#drawdown-metrics)
   - [Maximum Drawdown (MDD)](#7-maximum-drawdown-mdd)
   - [Drawdown Outperformance](#8-drawdown-outperformance)
8. [Risk Metrics](#risk-metrics)
   - [Beta (β)](#9-beta-β--systematic-risk)
   - [Expected Return (CAPM)](#10-expected-return-capm)
   - [Sharpe Ratio](#11-sharpe-ratio)
   - [Sortino Ratio](#12-sortino-ratio)
   - [Information Ratio (IR)](#13-information-ratio-ir)
   - [Tracking Error (TE)](#14-tracking-error-te)
9. [Trade Metrics](#trade-metrics)
   - [Win Rate](#15-win-rate-hit-ratio)
   - [R-Multiple](#16-total-r-multiple)

### Part III: Visualizations & Charts
10. [Dashboard Charts](#dashboard-charts)
    - [Alpha Curve Chart](#alpha-curve-chart)
    - [Drawdown Chart (Underwater)](#drawdown-chart-underwater)
    - [Rolling Metrics Chart](#rolling-metrics-chart)
    - [Daily Returns Chart](#daily-returns-chart)
    - [Rolling Win Rate Chart](#rolling-win-rate-chart)
    - [R-Multiple Distribution Chart](#r-multiple-distribution-chart)
    - [Risk-Adjusted Comparison Chart](#risk-adjusted-comparison-chart)
    - [NAV History Chart](#nav-history-chart)
    - [Rolling Information Ratio Chart](#rolling-information-ratio-chart)
    - [Expected vs Actual Return Chart](#expected-vs-actual-return-chart)
    - [Comparative Drawdown Chart](#comparative-drawdown-chart)
    - [NAV vs High Watermark Chart](#nav-vs-high-watermark-chart)
    - [Rolling Tracking Error Chart](#rolling-tracking-error-chart)
11. [Assets Exposure Analysis](#assets-exposure-analysis)
    - [Pair Concentration Chart](#pair-concentration-chart)

### Part IV: Technical Details
12. [Edge Cases & Fallback Behavior](#edge-cases--fallback-behavior)
13. [Configuration](#configuration)
14. [References & Literature](#references--literature)

---

# Part I: Architecture & Core Concepts

## Calculation Architecture

Since trading is a discrete event while metrics require continuous time, a **Daily Equity Curve** is generated before any calculations:

```python
# Creating a calendar grid of days
# end_date = max(last_trade_date, today)
full_date_range = pd.date_range(start=start_date, end=end_date, freq='D')

# Forward Fill for days without trades
daily_profits_series = daily_profits.reindex(full_date_range, fill_value=0.0)
result_df['cumulative_profit'] = result_df['daily_profit'].cumsum()
result_df['nav'] = initial_balance + result_df['cumulative_profit']
```

**Key features:**
- The equity curve **extends to today**, even if the last trade was in the past
- Days without trades = days with zero profit (NAV remains unchanged)

**This is critical for:**
- Correct volatility calculation (idle days = days with zero risk)
- Synchronization with the benchmark (BTC trades 24/7)
- Accurate correlation calculations

---

## Tech Stack

| Component | Technologies |
|-----------|-------------|
| **Backend** | Python 3.12+, FastAPI 0.115, Pandas 2.2, NumPy 1.26, uvicorn |
| **Frontend** | React 19, Vite 7.2, Tailwind CSS 4, Recharts 3.x |
| **Market Data** | ccxt 4.x (Binance API), local cache btc_cache.csv |
| **Database** | SQLite |
| **Charts** | Recharts (PieChart, BarChart, LineChart, AreaChart, ComposedChart) |
| **Timezone** | pytz 2024.1 (Europe/Kiev with DST support) |

---

## Timezone Management

The entire system uses **Kyiv time (Europe/Kiev)** for all date and time operations, including:

### 🕐 Centralized Time Handling

```python
# backend/timezone_utils.py
KYIV_TZ = pytz.timezone('Europe/Kiev')

def get_current_datetime_kyiv() -> datetime:
    """Current time in Kyiv (UTC+2/+3 depending on DST)"""
    return datetime.now(pytz.UTC).astimezone(KYIV_TZ)

def get_current_date_kyiv() -> date:
    """Current date in Kyiv"""
    return get_current_datetime_kyiv().date()
```

### 🌍 Where It's Used

1. **BTC Data Service** — all timestamps from Binance API are converted to Kyiv time:
   ```python
   df['date'] = pd.to_datetime(df['timestamp'], unit='ms', utc=True).dt.tz_convert(KYIV_TZ)
   ```

2. **Portfolio Analyzer** — all calculations use timezone-aware dates:
   ```python
   df['date'] = ensure_timezone_aware(df['date'])  # Automatic conversion
   full_date_range = pd.date_range(start=start, end=end, freq='D', tz=KYIV_TZ)
   ```

3. **Database** — dates are stored in ISO 8601 format (YYYY-MM-DD) and converted to timezone-aware on read:
   ```python
   df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')  # For writing
   df['date'] = ensure_timezone_aware(df['date'])  # On read
   ```

### ⏰ DST (Daylight Saving Time) Support

The system **automatically** handles summer/winter time transitions thanks to pytz:

- **Winter time (standard)**: UTC+2 (from the last Sunday of October)
- **Summer time (DST)**: UTC+3 (from the last Sunday of March)

### 🔧 Helper Functions

```python
def ensure_timezone_aware(series: pd.Series, tz=KYIV_TZ) -> pd.Series:
    """
    Safe conversion of pandas Series to timezone-aware dates.
    
    - If dates are naive (no timezone) → adds KYIV_TZ
    - If dates already have timezone → converts to KYIV_TZ
    """
    dt_series = pd.to_datetime(series)
    if dt_series.dt.tz is None:
        return dt_series.dt.tz_localize(tz)
    else:
        return dt_series.dt.tz_convert(tz)
```

**Advantages:**
- ✅ Single timezone for the entire system
- ✅ Automatic DST handling without losing hours
- ✅ Consistency between BTC data, trades, and metrics
- ✅ Correct comparisons and merge operations between DataFrames

---

## API Endpoints

### Core Metrics

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/metrics` | All portfolio metrics |
| GET | `/api/equity-curve` | NAV chart data |
| GET | `/api/assets-exposure` | Per-pair statistics |
| GET | `/api/trades` | Trade list |

### Chart Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/charts/alpha-curve` | Cumulative Alpha over time |
| GET | `/api/charts/drawdown` | Underwater chart (drawdowns) |
| GET | `/api/charts/rolling-metrics` | Rolling Beta and Correlation |
| GET | `/api/charts/daily-returns` | Daily P&L |
| GET | `/api/charts/rolling-win-rate` | Win Rate over rolling window |
| GET | `/api/charts/r-multiple-distribution` | R-Multiple distribution across trades |
| GET | `/api/charts/risk-adjusted-comparison` | Sharpe/Sortino comparison |
| GET | `/api/charts/nav-history` | NAV history |
| GET | `/api/charts/rolling-information-ratio` | Rolling IR |
| GET | `/api/charts/expected-vs-actual-return` | CAPM vs Actual |
| GET | `/api/charts/comparative-drawdown` | Portfolio vs BTC drawdown |
| GET | `/api/charts/nav-vs-high-watermark` | NAV and HWM |
| GET | `/api/charts/rolling-tracking-error` | Rolling TE |

**Query Parameters (for all chart endpoints):**
- `type` — filter by trade type (Futures, Spot)
- `style` — filter by style (Scalp, Intraday, Swing)
- `direction` — filter by direction (Long, Short)
- `status` — filter by status (Closed, Open)
- `pair` — filter by trading pair
- `date_from`, `date_to` — date range
- `window` — rolling window size (default: 20)

---

# Part II: Portfolio Metrics

## Core NAV Metrics

### 1. Net Asset Value (NAV)

**Definition:** Net asset value of the portfolio — the key indicator for evaluating investment performance according to GIPS® (Global Investment Performance Standards). NAV reflects the current market value of all positions including realized and unrealized profits/losses.

**Formula:**
$$NAV_t = \text{Initial Capital} + \sum_{i=0}^{t} \text{Realized P\&L}_i + \sum_{j} \text{Unrealized P\&L}_j$$

**Code:**
```python
daily_profits['cumulative_profit'] = daily_profits['daily_profit'].cumsum()
daily_profits['nav'] = initial_balance + daily_profits['cumulative_profit']
```

**Interpretation:**
| Condition | Meaning |
|-----------|---------|
| NAV > Initial Balance | Portfolio is profitable |
| NAV = Initial Balance | Break-even state |
| NAV < Initial Balance | Portfolio is at a loss |

**Practical use:**
- Base for calculating all return-based metrics
- Comparison with High Watermark for drawdown assessment
- Monitoring capital growth dynamics

---

### 2. Portfolio Return (%)

**Definition:** Percentage return of the portfolio since inception.

**Formula:**
$$R_p = \frac{NAV_{current} - NAV_{start}}{NAV_{start}} \times 100\%$$

**Example:** 
- Initial: $100,000
- Current: $150,000
- Return: $(150000 - 100000) / 100000 \times 100 = 50\%$

---

### 3. High Watermark (HWM)

**Definition:** Historical maximum of the portfolio's Net Asset Value (NAV). Per hedge fund industry standards, HWM is used for performance fee calculation — the manager receives a premium only for new profitability highs.

**Formula:**
$$HWM = \max(NAV_0, NAV_1, NAV_2, \dots, NAV_t)$$

**Code:**
```python
high_watermark = nav_df['nav'].expanding(min_periods=1).max()
```

**Interpretation:**
| Condition | Meaning |
|-----------|---------|
| NAV = HWM | Portfolio is at its all-time high |
| NAV < HWM | Portfolio is in drawdown (difference = current drawdown) |

**Practical use:**
- Current drawdown calculation: `Current DD = (NAV - HWM) / HWM × 100%`
- Performance fee calculation in hedge funds
- Psychological benchmark for the trader

---

### 4. Total Profit (Realized P&L)

**Definition:** Cumulative realized profit or loss from all closed positions. Per GIPS® (Global Investment Performance Standards), realized P&L accounts only for actually closed trades and reflects the monetary result of trading activity.

**Formula:**
$$\text{Total P\&L} = \sum_{i=1}^{n} \text{Realized Profit/Loss}_i = \sum_{i=1}^{n} [(\text{Exit Price}_i - \text{Entry Price}_i) \times \text{Position Size}_i - \text{Fees}_i]$$

**Interpretation:**
| Value | Description |
|-------|-------------|
| Positive | Net trading profit |
| Zero | Break-even result |
| Negative | Net trading loss |

---

## Benchmark & Excess Return

### 5. Benchmark Performance (BTC)

**Definition:** Performance benchmark. Shows how much an investor would have earned by simply buying BTC at the beginning of the period (HODL strategy).

**Formula:**
$$R_{BTC} = \frac{Price_{BTC, end} - Price_{BTC, start}}{Price_{BTC, start}} \times 100\%$$

**Normalization for visualization:**
```python
# Scaling BTC to the portfolio's initial capital
benchmark_df['benchmark_nav'] = benchmark_df['price'] / benchmark_start * initial_balance
```

**Data source:** Binance API via ccxt with local caching in `btc_cache.csv`.

---

### 6. Excess Return (Alpha, α)

**Definition:** Excess return of the portfolio above the benchmark return (BTC). In Markowitz portfolio theory and CAPM, Alpha represents the "pure" added value of active management — profit not explained by market risk.

**Formula (Jensen's Alpha simplified):**
$$\alpha = R_p - R_\beta$$

*where:*
- $R_p$ = Portfolio Return
- $R_\beta$ = Benchmark Return (BTC)

**Interpretation (per Jensen, 1968):**
| Value | Interpretation |
|-------|----------------|
| α > 0 | Strategy generates excess return — active management is justified |
| α = 0 | Result matches passive HODL strategy |
| α < 0 | Strategy destroys value — better to hold the benchmark |

**Example:**
- Portfolio Return: +50%
- BTC Return: +30%
- Alpha: +20% (strategy earned 20% more than the market)

**Source:** Jensen M. (1968) "The Performance of Mutual Funds", Journal of Finance

---

## Drawdown Metrics

### 7. Maximum Drawdown (MDD)

**Definition:** The largest relative decline in portfolio value from a historical peak to the subsequent trough. Per CFA Institute and GIPS®, MDD is a critical risk metric showing maximum potential losses and the "tail risk" of a strategy.

**Formula:**
1. **Running Peak:** $Peak_t = \max(NAV_0, NAV_1, \dots, NAV_t)$
2. **Drawdown:** $DD_t = \frac{NAV_t - Peak_t}{Peak_t}$
3. **Max Drawdown:** $MDD = \min(DD_0, DD_1, \dots, DD_{now})$

**Code:**
```python
peak = nav_series.expanding(min_periods=1).max()
drawdown = (nav_series - peak) / peak
max_dd = drawdown.min()

# Recovery Days - time to recover to a new peak
dd_end_idx = drawdown.idxmin()  # Point of maximum drawdown
recovery_mask = drawdown.loc[dd_end_idx:] >= 0
if recovery_mask.any():
    recovery_idx = recovery_mask.idxmax()
    recovery_days = (recovery_idx - dd_end_idx).days
else:
    recovery_days = -1  # Not yet recovered
```

**Interpretation (per Burke, 1994):**
| MDD | Risk Level |
|-----|------------|
| 0% to -10% | Conservative strategy with low risk |
| -10% to -20% | Moderate risk |
| -20% to -30% | Aggressive strategy |
| > -30% | High risk — potentially catastrophic losses |

**Source:** Magdon-Ismail M., Atiya A. (2004) "Maximum Drawdown", Risk Magazine

---

### 8. Drawdown Outperformance

**Definition:** The difference between the maximum drawdown of the portfolio and the benchmark (BTC). Shows how effectively the strategy protects capital during market downturns.

**Formula:**
$$DD_{outperform} = MDD_{portfolio} - MDD_{BTC}$$

**Why subtracting negatives works:** MDD values are always negative. Example:
- Portfolio MDD: -10%
- BTC MDD: -40%
- Outperformance: $-10\% - (-40\%) = +30\%$

**Interpretation:**
| Value | Interpretation |
|-------|----------------|
| > 0 | Portfolio is more stable than BTC — better risk management |
| = 0 | Similar drawdown levels |
| < 0 | Portfolio draws down deeper than BTC — higher risk |

---

## Risk Metrics

### 9. Beta (β) — Systematic Risk

**Definition:** A measure of systematic (market) risk from the Capital Asset Pricing Model (CAPM). Beta shows portfolio sensitivity to benchmark movements. It is a key parameter for assessing market exposure and expected return per Sharpe-Lintner theory.

**Formula:**
$$\beta = \frac{Cov(R_p, R_\beta)}{Var(R_\beta)}$$

*where:*
- $R_p$ — daily portfolio returns
- $R_\beta$ — daily BTC returns
- $Cov$ — covariance
- $Var$ — variance

**Code:**
```python
covariance = aligned['portfolio'].cov(aligned['benchmark'])
variance = aligned['benchmark'].var()
beta = covariance / variance
```

**Interpretation (per CAPM):**
| Beta | Characteristic | Example |
|------|----------------|---------|
| β = 1.0 | Portfolio moves in sync with the market | BTC +10% → Portfolio +10% |
| β > 1.0 | Aggressive strategy — amplifies market moves | β=1.5: BTC +10% → Portfolio +15% |
| β < 1.0 | Conservative strategy — smooths market moves | β=0.5: BTC +10% → Portfolio +5% |
| β ≈ 0 | Market-neutral strategy | Independent of the market |
| β < 0 | Counter-trend strategy (short-bias) | BTC +10% → Portfolio -X% |

**Source:** Sharpe W. (1964) "Capital Asset Prices", Journal of Finance

---

### 10. Expected Return (CAPM)

**Definition:** Theoretically expected portfolio return based on the Capital Asset Pricing Model. CAPM, developed by Sharpe (1964) and Lintner (1965), postulates a linear relationship between expected return and systematic risk (Beta).

**Formula:**
$$E(R_p) = R_f + \beta \times (R_m - R_f)$$

*where:*
- $R_f$ = Risk-Free Rate (4% annual, US Treasury)
- $R_m$ = Market Return (BTC)
- $\beta$ = Portfolio Beta
- $(R_m - R_f)$ = Market Risk Premium

**Example:**
- Beta: 1.2
- BTC Return: 30%
- Risk-Free: 4%
- Expected Return: $4\% + 1.2 \times (30\% - 4\%) = 35.2\%$
- If actual Return is 40% → Alpha = 40% - 35.2% = +4.8%

**Interpretation:**
| Condition | Meaning |
|-----------|---------|
| Actual > Expected | Positive Alpha — strategy generates excess return |
| Actual = Expected | Zero Alpha — return matches the risk taken |
| Actual < Expected | Negative Alpha — strategy doesn't compensate for risk |

**CAPM Limitations:**
- Assumes efficient markets
- Doesn't account for other risk factors (size, value, momentum)

**Source:** Sharpe W. (1964), Lintner J. (1965) — CAPM originators

---

### 11. Sharpe Ratio

**Definition:** The classic risk-adjusted performance measure developed by Nobel laureate William Sharpe (1966). Measures excess return per unit of total risk (volatility). The gold standard for comparing investment strategies.

**Formula:**
$$SR = \frac{\overline{R_p} - R_f}{\sigma_p} \times \sqrt{365}$$

*where:*
- $\overline{R_p}$ — average daily portfolio return
- $R_f$ — risk-free rate (daily)
- $\sigma_p$ — standard deviation of returns (volatility)
- $\sqrt{365}$ — annualization factor for crypto (24/7/365)

**Code:**
```python
rf_periodic = risk_free_rate / 365
excess_returns = portfolio_returns - rf_periodic
sharpe = (excess_returns.mean() / portfolio_returns.std()) * np.sqrt(365)
```

**Interpretation (per Sharpe, 1994):**
| Sharpe Ratio | Rating |
|--------------|--------|
| SR < 0 | Return below risk-free rate — ineffective strategy |
| 0 < SR < 1 | Sub-optimal risk-adjusted return |
| 1 < SR < 2 | Good result — typical for professional funds |
| 2 < SR < 3 | Excellent result — top quartile of hedge funds |
| SR > 3 | Exceptional performance (suspicion of overfitting or luck) |

**Limitations:** Sharpe Ratio penalizes both negative and positive volatility equally.

**Source:** Sharpe W. (1994) "The Sharpe Ratio", Journal of Portfolio Management

---

### 12. Sortino Ratio

**Definition:** A modification of the Sharpe Ratio proposed by Frank Sortino (1991) that only considers downside risk. Unlike Sharpe, it doesn't penalize positive volatility, making it more relevant for asymmetric distributions (cryptocurrencies, options strategies).

**Formula:**
$$Sortino = \frac{\overline{R_p} - R_f}{\sigma_d} \times \sqrt{365}$$

**Downside Deviation:**
$$\sigma_d = \sqrt{\frac{\sum_{r_i < 0} r_i^2}{N}}$$

**Code:**
```python
negative_returns = portfolio_returns[portfolio_returns < 0]
downside_deviation = np.sqrt((negative_returns ** 2).mean())
sortino = (excess_returns.mean() / downside_deviation) * np.sqrt(365)

# Edge case: no negative returns
if len(negative_returns) == 0:
    sortino = 99.9999  # Mathematically ∞
```

**Interpretation:**
| Sortino Ratio | Rating |
|---------------|--------|
| Sortino < 0 | Negative return adjusted for downside risk |
| 0 < Sortino < 1 | Acceptable performance level |
| 1 < Sortino < 2 | Good downside risk management |
| Sortino > 2 | Excellent drawdown protection |

**When to use instead of Sharpe:**
- For strategies with positive skew (upside > downside)
- When downside protection matters more than total volatility
- For cryptocurrencies (frequent sharp moves up shouldn't be penalized)

**Source:** Sortino F., van der Meer R. (1991) "Downside Risk", Journal of Portfolio Management

---

### 13. Information Ratio (IR)

**Definition:** A measure of active management effectiveness that evaluates the consistency of Alpha generation relative to the benchmark. Per CFA Institute, IR shows how consistently the manager outperforms the benchmark adjusted for tracking risk.

**Formula:**
$$IR = \frac{\overline{R_p - R_\beta}}{TE} \times \sqrt{365}$$

*where TE (Tracking Error) — volatility of excess returns.*

**Code:**
```python
tracking_diff = aligned['portfolio'] - aligned['benchmark']
mean_diff = tracking_diff.mean()
std_diff = tracking_diff.std()
ir = (mean_diff / std_diff) * np.sqrt(365)
```

**Interpretation (per Grinold & Kahn, 1999):**
| Information Ratio | Rating |
|-------------------|--------|
| IR < 0 | Systematic underperformance vs benchmark |
| 0 < IR < 0.5 | Average active management |
| 0.5 < IR < 0.75 | Good result |
| 0.75 < IR < 1.0 | Very good result |
| IR > 1.0 | Exceptional performance (top decile of managers) |

**Relationship with other metrics:**
$$IR = \frac{Alpha}{Tracking Error}$$

**Source:** Grinold R., Kahn R. (1999) "Active Portfolio Management", McGraw-Hill

---

### 14. Tracking Error (TE)

**Definition:** The volatility of the difference between portfolio and benchmark returns. Per CFA Institute, TE measures "active risk" — how much portfolio results deviate from the benchmark. It's the denominator in the Information Ratio formula.

**Formula:**
$$TE = \sigma(R_p - R_\beta) \times \sqrt{365} \times 100\%$$

**Code:**
```python
tracking_diff = portfolio_returns - benchmark_returns
te = tracking_diff.std() * np.sqrt(365) * 100
```

**Interpretation (per Grinold & Kahn):**
| Tracking Error | Strategy Type |
|----------------|--------------|
| TE ≈ 0% | Index-tracking strategy (passive) |
| TE < 5% | Low active risk (enhanced index) |
| 5% < TE < 10% | Moderate active risk |
| 10% < TE < 15% | High active risk |
| TE > 15% | Aggressive active strategy |

**Source:** CFA Institute, GIPS® Standards

---

## Trade Metrics

### 15. Win Rate (Hit Ratio)

**Definition:** Percentage of profitable trades out of the total number of closed positions. A basic accuracy metric for a trading system.

**Formula:**
$$Win\ Rate = \frac{N_{winning}}{N_{total}} \times 100\%$$

**Code:**
```python
winning_trades = len([t for t in trades if t.profit_amount > 0])
win_rate = (winning_trades / total_trades) * 100

# Important: Break-even trades (P&L = $0) are NOT counted as winning
```

**Interpretation:**
| Win Rate | Rating |
|----------|--------|
| < 40% | Low accuracy — requires high Reward/Risk ratio |
| 40-50% | Typical for trend-following strategies |
| 50-60% | Good accuracy |
| > 60% | High accuracy (typical for mean-reversion) |

**Important to understand:**
- A 40% Win Rate can be profitable (if Avg Win >> Avg Loss)
- A 60% Win Rate can be unprofitable (if Avg Loss >> Avg Win)
- For a complete picture, analyze together with Expectancy and Profit Factor

---

### 16. Total R-Multiple

**Definition:** Cumulative profit expressed in risk units (R), where R = planned risk per trade (stop-loss). The concept was popularized by Van Tharp in "Trade Your Way to Financial Freedom". Allows standardizing results regardless of position sizes.

**Formula:**
$$R\text{-}Multiple = \frac{P\&L}{\text{Initial Risk (Stop-Loss)}}$$

$$Total\ R = \sum_{i=1}^{n} R\text{-}Multiple_i$$

**Example:**
- Trade P&L: +$500
- Initial Risk: $200
- R-Multiple: $500 / $200 = +2.5R

**Interpretation:**
| Total R | Rating |
|---------|--------|
| R < 0 | Overall loss in risk units |
| 0 < R < 10 | Weak result |
| 10 < R < 30 | Good result |
| 30 < R < 50 | Very good result |
| R > 50 | Excellent result |

**Source:** Van Tharp (1998) "Trade Your Way to Financial Freedom"

---

# Part III: Visualizations & Charts

## Dashboard Charts

Each metric on the Dashboard has a corresponding chart that opens in a modal window when clicking on the metric card.

---

### Alpha Curve Chart

**Metric:** EXCESS RETURN  
**Visualization type:** Line Chart (AreaChart with gradient)  
**Color:** Green (#10b981)

**What it shows:** Cumulative excess return (Alpha) of the portfolio relative to BTC over time.

**Chart interpretation:**
| Pattern | Meaning |
|---------|---------|
| Upward trend | Consistent market outperformance |
| Downward trend | Systematic underperformance vs benchmark |
| Flat | Results close to passive investing |
| Curve volatility | Alpha generation stability |

**API Endpoint:** `GET /api/charts/alpha-curve`

**Point formula:**
$$\alpha_t = \sum_{i=0}^{t} (R_{p,i} - R_{\beta,i})$$

---

### Drawdown Chart (Underwater)

**Metric:** MAX DRAWDOWN  
**Visualization type:** Composed Chart (Area + Area)  
**Colors:** Purple (Portfolio), Gray (BTC)

**What it shows:** All portfolio and benchmark drawdowns relative to their respective High Watermarks over time.

**Chart interpretation:**
| Element | Meaning |
|---------|---------|
| Zero line | Portfolio at historical maximum (HWM) |
| Depth of decline | Drawdown magnitude |
| Width of decline | Duration "underwater" until recovery |
| Comparison with BTC | Risk management effectiveness |

**API Endpoint:** `GET /api/charts/drawdown`

**Reference Line:** Y = 0 (High Watermark level)

---

### Rolling Metrics Chart

**Metric:** BETA (β)  
**Visualization type:** Composed Chart (Line + Line)  
**Colors:** Purple (Beta), Blue (Correlation)

**What it shows:** Beta and correlation dynamics of the portfolio with BTC over a rolling window (default: 20 periods).

**Chart interpretation:**
| Pattern | Meaning |
|---------|---------|
| Stable Beta | Consistent market exposure |
| Volatile Beta | Adaptive or inconsistent strategy |
| Beta → 0 | Moving toward market-neutral |
| Correlation → 0 | Growing independence from the market |

**API Endpoint:** `GET /api/charts/rolling-metrics?window=20`

**Parameters:**
- `window` — rolling window size (default: 20)

---

### Daily Returns Chart

**Metric:** TOTAL PROFIT  
**Visualization type:** Bar Chart  
**Colors:** Green (profit), Red (loss)

**What it shows:** Daily realized P&L as a bar chart.

**Chart interpretation:**
| Element | Meaning |
|---------|---------|
| Green bars | Profitable days |
| Red bars | Loss days |
| Bar height | P&L magnitude |
| Distribution | Frequency of profitable vs loss days |

**API Endpoint:** `GET /api/charts/daily-returns`

**Practical use:**
- Analyzing profitability distribution over time
- Identifying patterns (most profitable days of the week)
- Assessing daily result volatility

---

### Rolling Win Rate Chart

**Metric:** WIN RATE  
**Visualization type:** Line Chart  
**Color:** Green (#10b981)

**What it shows:** Win Rate dynamics over a rolling window.

**Chart interpretation:**
| Pattern | Meaning |
|---------|---------|
| Stable Win Rate | Reliable trading system |
| Volatile Win Rate | Dependence on market conditions |
| Upward trend | Improving entry accuracy |
| Downward trend | Deteriorating accuracy |

**API Endpoint:** `GET /api/charts/rolling-win-rate?window=20`

**Reference Line:** Y = 50% (break-even for a system with R:R = 1:1)

---

### R-Multiple Distribution Chart

**Metric:** TOTAL R MULTIPLE  
**Visualization type:** Bar Chart  
**Colors:** Green (>0), Red (<0)

**What it shows:** Distribution of individual trade results in risk units (R).

**Chart interpretation:**
| Element | Meaning |
|---------|---------|
| Green bars | Profitable trades (+R) |
| Red bars | Losing trades (-R) |
| Bar height | Number of trades in bucket |
| Right tail | Large wins (important for profitability) |
| Distribution shape | Result asymmetry |

**API Endpoint:** `GET /api/charts/r-multiple-distribution`

**Practical use:**
- Assessing risk management quality
- Analyzing the ratio of large wins to losses
- Standardized comparison of different strategies

---

### Risk-Adjusted Comparison Chart

**Metric:** SHARPE RATIO / SORTINO RATIO  
**Visualization type:** Bar Chart  
**Color:** Purple (#a855f7)

**What it shows:** Comparison of risk-adjusted metrics between the portfolio and benchmark (BTC).

**Features:**
- One chart for Sharpe, a separate one for Sortino (filtered by `metricType`)
- Allows visual comparison of active trading vs HODL effectiveness
- Bars: "Portfolio" vs "BTC (HODL)"

**API Endpoint:** `GET /api/charts/risk-adjusted-comparison`

**Interpretation:**
| Comparison | Meaning |
|------------|---------|
| Portfolio > BTC | Active strategy is more efficient than passive |
| Portfolio = BTC | Equal risk-adjusted efficiency |
| Portfolio < BTC | HODL would have been a better choice |

---

### NAV History Chart

**Metric:** CURRENT NAV  
**Visualization type:** Line Chart  
**Color:** Green (#10b981)

**What it shows:** Net asset value dynamics of the portfolio over time.

**Chart interpretation:**
| Element | Meaning |
|---------|---------|
| Upward trend | Capital growth |
| Curve volatility | Strategy risk |
| Peaks | High Watermarks |
| Last value | Current NAV (displayed above the chart) |

**API Endpoint:** `GET /api/charts/nav-history`

**Y-axis formatting:** `$Xk` (thousands of dollars)

---

### Rolling Information Ratio Chart

**Metric:** INFO RATIO  
**Visualization type:** Line Chart  
**Color:** Blue (#3b82f6)

**What it shows:** Information Ratio dynamics over a rolling window (default: 20 periods).

**Chart interpretation:**
| Pattern | Meaning |
|---------|---------|
| Stable IR > 0 | Consistent market outperformance |
| Volatile IR | Results depend on market conditions |
| IR oscillating around 0 | No stable Alpha |
| Trend | Improving/deteriorating manager skill |

**API Endpoint:** `GET /api/charts/rolling-information-ratio?window=20`

**Reference Line:** Y = 0

---

### Expected vs Actual Return Chart

**Metric:** EXP. RETURN  
**Visualization type:** Bar Chart  
**Color:** Purple (#a855f7)

**What it shows:** Comparison of theoretically expected return (CAPM) with the portfolio's actual return.

**Structure:**
- Bar 1: "Expected Return" — calculated via CAPM
- Bar 2: "Actual Return" — real portfolio return

**API Endpoint:** `GET /api/charts/expected-vs-actual-return`

**Interpretation:**
| Comparison | Meaning |
|------------|---------|
| Actual > Expected | Positive Jensen's Alpha |
| Actual = Expected | Return matches the risk taken |
| Actual < Expected | Negative Alpha — insufficient risk compensation |

---

### Comparative Drawdown Chart

**Metric:** DD OUTPERFORM  
**Visualization type:** Composed Chart (Line + Line)  
**Colors:** Purple (Portfolio), Gray (BTC)

**What it shows:** Overlaid drawdown charts of the portfolio and BTC for direct comparison.

**Chart interpretation:**
| Situation | Meaning |
|-----------|---------|
| Portfolio above 0, BTC below | Protection from market decline |
| Both falling synchronously | High Beta, no protection |
| Portfolio falls deeper | Strategy amplifies losses |
| Portfolio recovers faster | Better risk management |

**API Endpoint:** `GET /api/charts/comparative-drawdown`

**Reference Line:** Y = 0 (High Watermark)

---

### NAV vs High Watermark Chart

**Metric:** HIGH WATERMARK  
**Visualization type:** Area Chart with Line overlay  
**Colors:** Green area (NAV), Yellow dashed line (HWM)

**What it shows:** Current NAV relative to the historical maximum (High Watermark).

**Visual elements:**
- Green fill: NAV over time
- Yellow dashed line: Expanding maximum (HWM)
- Status indicator: "At Peak" (green) or "In Drawdown" (red)

**API Endpoint:** `GET /api/charts/nav-vs-high-watermark`

**Interpretation:**
| Visual Pattern | Meaning |
|----------------|---------|
| NAV touches HWM | Portfolio is at its peak |
| Gap between lines | Current drawdown magnitude |
| HWM — horizontal line | Period without new highs |

---

### Rolling Tracking Error Chart

**Metric:** TRACKING ERROR  
**Visualization type:** Line Chart  
**Color:** Orange (#f97316)

**What it shows:** Tracking Error dynamics over a rolling window — excess return volatility.

**Chart interpretation:**
| Pattern | Meaning |
|---------|---------|
| Stable TE | Consistent activity level |
| Increasing TE | Strategy becoming more aggressive |
| Decreasing TE | Converging toward the benchmark |
| High TE | Potentially high Alpha, but also high risk |

**API Endpoint:** `GET /api/charts/rolling-tracking-error?window=20`

**Y-axis formatting:** Percentage (%)

---

## Assets Exposure Analysis

### Table Structure

**Component:** AssetsExposure  
**Data:** Aggregated statistics per trading pair

**Table columns:**
| Column | Description |
|--------|-------------|
| Pair | Trading pair (BTC, ETH, etc.) |
| Long | Number of Long positions |
| Short | Number of Short positions |
| Long P&L | Profit from Long positions |
| Short P&L | Profit from Short positions |
| Total P&L | Cumulative P&L per pair |
| Win Rate | Percentage of profitable trades |
| Trades | Total number of trades |

**Practical use (per CFA Institute Portfolio Management):**
- Identifying the most profitable instruments
- Detecting directional edge (Long vs Short)
- Analyzing risk concentration across assets
- Optimizing capital allocation between pairs

**API Endpoint:** `GET /api/assets-exposure`

---

### Pair Concentration Chart

**Visualization type:** Donut Chart (PieChart with innerRadius)  
**Opens:** When clicking the triangle in the top-right corner of the Assets Exposure block

**What it shows:** Visualization of trading activity concentration across instruments.

**Theoretical basis:** According to Modern Portfolio Theory (Markowitz, 1952), diversification reduces unsystematic (specific) portfolio risk.

**Visual elements:**
- Segment size: Share of trades per instrument
- Color: Unique per pair
- Legend: Pair name + percentage
- Tooltip: Detailed statistics (trades, long/short, P&L, win rate)

**Concentration assessment:**
| Concentration | Risk Level |
|---------------|------------|
| > 50% in one pair | High idiosyncratic risk |
| 30-50% | Moderate concentration |
| < 30% | Good diversification |

**Excessive concentration risks:**
- Asset-specific news can critically impact the portfolio
- Liquidity of a single instrument may be limited
- Correlation of results with one market

**Formulas:**
$$Concentration = \frac{\text{Trades in Pair}}{\text{Total Trades}} \times 100\%$$

$$HHI = \sum_{i=1}^{n} share_i^2$$

*where HHI (Herfindahl-Hirschman Index) — a measure of overall concentration*

**Source:** Markowitz H. (1952) "Portfolio Selection", Journal of Finance

---

# Part IV: Technical Details

## Edge Cases & Fallback Behavior

### Handling Missing Data

**Insufficient history (< 2 days):**
```python
if len(portfolio_returns) < 2:
    return 0.0  # Cannot calculate volatility metrics
```

**Missing BTC data:**
```python
# Fallback simulation with crypto market volatility
np.random.seed(42)  # For reproducibility
initial_price = 40000
returns = np.random.normal(0.001, 0.03, num_days)  # μ=0.1%, σ=3%
prices = initial_price * np.cumprod(1 + returns)
```

**No trades:**
```python
# Returns empty metrics
return PortfolioMetrics(
    total_profit=0.0,
    nav=initial_balance,
    sharpe_ratio=0.0,
    # ... all coefficients = 0.0
    risk_level="N/A"
)
```

**30D rolling metrics with < 30 days of history:**
```python
days_available = min(30, len(portfolio_returns))
port_30d = portfolio_returns.tail(days_available)  # Use all available
```

**NaN values:**
```python
def safe_float(value: float) -> float:
    """Converts NaN to 0.0"""
    if pd.isna(value) or np.isinf(value):
        return 0.0
    return float(value)
```

**Zero volatility (Sharpe undefined):**
```python
if std_returns == 0:
    return 0.0
```

**No negative returns (Sortino):**
```python
if len(negative_returns) == 0:
    return 99.9999  # Mathematically ∞, practically very high value
```

---

## Configuration

**File:** `backend/models.py` → `SettingsModel`

```python
class SettingsModel(BaseModel):
    initial_balance: float = 100000.0  # Starting capital
    risk_free_rate: float = 0.04       # 4% annual (US Treasury)
```

**Chart endpoint parameters:**
| Parameter | Default | Description |
|-----------|---------|-------------|
| window | 20 | Rolling window size for rolling metrics |
| type | None | Filter by trade type (Futures, Spot) |
| style | None | Filter by style (Scalp, Intraday, Swing) |
| direction | None | Filter by direction (Long, Short) |
| status | None | Filter by status (Closed, Open) |
| pair | None | Filter by trading pair |
| date_from | None | Period start |
| date_to | None | Period end |

---

## References & Literature

### Academic Sources

| Author | Year | Work | Application |
|--------|------|------|-------------|
| Markowitz H. | 1952 | "Portfolio Selection", Journal of Finance | Modern Portfolio Theory, Diversification |
| Sharpe W. | 1964 | "Capital Asset Prices: A Theory of Market Equilibrium", Journal of Finance | CAPM, Beta |
| Lintner J. | 1965 | "The Valuation of Risk Assets", Review of Economics and Statistics | CAPM |
| Jensen M. | 1968 | "The Performance of Mutual Funds", Journal of Finance | Jensen's Alpha |
| Sortino F., van der Meer R. | 1991 | "Downside Risk", Journal of Portfolio Management | Sortino Ratio |
| Sharpe W. | 1994 | "The Sharpe Ratio", Journal of Portfolio Management | Sharpe Ratio |
| Burke G. | 1994 | "A Sharper Sharpe Ratio" | Drawdown Analysis |
| Van Tharp | 1998 | "Trade Your Way to Financial Freedom" | R-Multiple |
| Grinold R., Kahn R. | 1999 | "Active Portfolio Management", McGraw-Hill | Information Ratio, Tracking Error |
| Magdon-Ismail M., Atiya A. | 2004 | "Maximum Drawdown", Risk Magazine | MDD Analysis |

### Professional Standards

- **CFA Institute** — Chartered Financial Analyst Program Curriculum
- **GIPS®** — Global Investment Performance Standards
- **CAIA** — Chartered Alternative Investment Analyst

---

## Glossary

| Term | Definition |
|------|------------|
| **Alpha (α)** | Excess return above the benchmark |
| **Beta (β)** | Sensitivity to market risk |
| **Benchmark** | Reference for comparison (BTC) |
| **CAPM** | Capital Asset Pricing Model |
| **Drawdown** | Decline from peak to trough |
| **HWM** | High Watermark — all-time high NAV |
| **IR** | Information Ratio — Alpha consistency |
| **MDD** | Maximum Drawdown — largest drawdown |
| **NAV** | Net Asset Value — net asset worth |
| **R-Multiple** | Profit in risk units |
| **Sharpe Ratio** | Risk-adjusted return (total volatility) |
| **Sortino Ratio** | Risk-adjusted return (downside volatility) |
| **TE** | Tracking Error — excess return volatility |
| **Win Rate** | Percentage of profitable trades |

---

**Documentation version:** 3.0  
**Last updated:** February 2026  
**Author:** Equilibrium Trading Journal System
