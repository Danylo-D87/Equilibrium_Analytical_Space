# 📊 Fundamental — Crypto Trading Journal & Portfolio Analytics

Повна документація системи аналізу торгового журналу з професійною аналітикою ефективності криптовалютного портфеля.

> **Важливо:** Система адаптована під ринок криптовалют (режим роботи 24/7/365). Risk Free Rate конвертується в денну ставку через **ділення на 365**, а результати метрик **annualize** через множник $\sqrt{365}$ для коректного відображення річної волатильності.

---

## 📑 Зміст

### Частина I: Архітектура та базові концепції
1. [Архітектура розрахунків](#архітектура-розрахунків)
2. [Технічний стек](#технічний-стек)
3. [Timezone Management](#timezone-management)
4. [API Endpoints](#api-endpoints)

### Частина II: Метрики портфеля
5. [Базові метрики NAV](#базові-метрики-nav)
   - [Net Asset Value (NAV)](#1-net-asset-value-nav)
   - [Portfolio Return](#2-portfolio-return-)
   - [High Watermark](#3-high-watermark-hwm)
   - [Total Profit (Realized P&L)](#4-total-profit-realized-pl)
6. [Бенчмарк та Excess Return](#бенчмарк-та-excess-return)
   - [Benchmark Performance (BTC)](#5-benchmark-performance-btc)
   - [Excess Return (Alpha)](#6-excess-return-alpha-α)
7. [Метрики просадок](#метрики-просадок)
   - [Maximum Drawdown (MDD)](#7-maximum-drawdown-mdd)
   - [Drawdown Outperformance](#8-drawdown-outperformance)
8. [Ризик-метрики](#ризик-метрики)
   - [Beta (β)](#9-beta-β--systematic-risk)
   - [Expected Return (CAPM)](#10-expected-return-capm)
   - [Sharpe Ratio](#11-sharpe-ratio)
   - [Sortino Ratio](#12-sortino-ratio)
   - [Information Ratio (IR)](#13-information-ratio-ir)
   - [Tracking Error (TE)](#14-tracking-error-te)
9. [Торгові метрики](#торгові-метрики)
   - [Win Rate](#15-win-rate-hit-ratio)
   - [R-Multiple](#16-total-r-multiple)

### Частина III: Візуалізації та чарти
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

### Частина IV: Технічні деталі
12. [Edge Cases & Fallback Behavior](#edge-cases--fallback-behavior)
13. [Налаштування](#налаштування)
14. [Джерела та література](#джерела-та-література)

---

# Частина I: Архітектура та базові концепції

## Архітектура розрахунків

Оскільки трейдинг — це дискретна подія, а метрики вимагають неперервного часу, перед розрахунками генерується **Daily Equity Curve**:

```python
# Створення календарної сітки днів
# end_date = максимум з (дата_останньої_угоди, сьогодні)
full_date_range = pd.date_range(start=start_date, end=end_date, freq='D')

# Forward Fill для днів без угод
daily_profits_series = daily_profits.reindex(full_date_range, fill_value=0.0)
result_df['cumulative_profit'] = result_df['daily_profit'].cumsum()
result_df['nav'] = initial_balance + result_df['cumulative_profit']
```

**Особливості:**
- Equity curve **продовжується до сьогоднішнього дня**, навіть якщо останній трейд був в минулому
- Дні без угод = дні з нульовим прибутком (NAV залишається незмінним)

**Це критично для:**
- Коректного розрахунку волатильності (дні бездіяльності = дні з нульовим ризиком)
- Синхронізації з бенчмарком (BTC торгується 24/7)
- Точного розрахунку кореляцій

---

## Технічний стек

| Компонент | Технології |
|-----------|------------|
| **Backend** | Python 3.12+, FastAPI 0.115, Pandas 2.2, NumPy 1.26, uvicorn |
| **Frontend** | React 19, Vite 7.2, Tailwind CSS 4, Recharts 2.x |
| **Market Data** | ccxt 4.5 (Binance API), локальний кеш btc_cache.csv |
| **Database** | SQLite з CSV export |
| **Charts** | Recharts (PieChart, BarChart, LineChart, AreaChart, ComposedChart) |
| **Timezone** | pytz 2024.1 (Europe/Kiev з DST підтримкою) |

---

## Timezone Management

Вся система використовує **київський час (Europe/Kiev)** для всіх операцій з датами і часом, включаючи:

### 🕐 Централізована робота з часом

```python
# backend/timezone_utils.py
KYIV_TZ = pytz.timezone('Europe/Kiev')

def get_current_datetime_kyiv() -> datetime:
    """Поточний час в Києві (UTC+2/+3 залежно від DST)"""
    return datetime.now(pytz.UTC).astimezone(KYIV_TZ)

def get_current_date_kyiv() -> date:
    """Поточна дата в Києві"""
    return get_current_datetime_kyiv().date()
```

### 🌍 Де використовується

1. **BTC Data Service** — всі timestamp'и з Binance API конвертуються в київський час:
   ```python
   df['date'] = pd.to_datetime(df['timestamp'], unit='ms', utc=True).dt.tz_convert(KYIV_TZ)
   ```

2. **Portfolio Analyzer** — всі розрахунки використовують timezone-aware дати:
   ```python
   df['date'] = ensure_timezone_aware(df['date'])  # Автоматична конвертація
   full_date_range = pd.date_range(start=start, end=end, freq='D', tz=KYIV_TZ)
   ```

3. **Database** — дати зберігаються в форматі ISO 8601 (YYYY-MM-DD), а при читанні конвертуються в timezone-aware:
   ```python
   df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')  # Для запису
   df['date'] = ensure_timezone_aware(df['date'])  # При читанні
   ```

### ⏰ DST (Daylight Saving Time) Support

Система **автоматично** обробляє перехід на літній/зимовий час завдяки pytz:

- **Зимовий час (стандартний)**: UTC+2 (з останньої неділі жовтня)
- **Літній час (DST)**: UTC+3 (з останньої неділі березня)

**Критичні моменти:**
- При переході на літній час (березень): 02:00 → 03:00 (година пропускається)
- При переході на зимовий час (жовтень): 03:00 → 02:00 (година повторюється)

pytz коректно обробляє ці переходи, використовуючи `localize()` для naive timestamps і `astimezone()` для конвертації між timezone'ами.

### 🔧 Helper функції

```python
def ensure_timezone_aware(series: pd.Series, tz=KYIV_TZ) -> pd.Series:
    """
    Безпечна конвертація pandas Series в timezone-aware дати.
    
    - Якщо дати naive (без timezone) → додає KYIV_TZ
    - Якщо дати вже мають timezone → конвертує в KYIV_TZ
    """
    dt_series = pd.to_datetime(series)
    if dt_series.dt.tz is None:
        return dt_series.dt.tz_localize(tz)
    else:
        return dt_series.dt.tz_convert(tz)
```

### 📝 Приклад використання

```python
# Отримання поточної дати для API query
today = get_current_date_kyiv()  # 2026-02-02 за київським часом

# BTC дані з Binance (UTC) → Kyiv time
btc_data = btc_service.get_btc_data(start_date, end_date)
# btc_data['date'] матиме timestamp'и: 2024-01-01 00:00:00+02:00

# Розрахунок метрик
nav_series = portfolio_analyzer._calculate_nav_series(trades_df)
# Всі дати в nav_series автоматично в київському часі
```

**Переваги підходу:**
- ✅ Єдина часова зона для всієї системи
- ✅ Автоматична обробка DST без втрати годин
- ✅ Консистентність між BTC даними, трейдами і метриками
- ✅ Коректні порівняння і merge операції між DataFrame'ами

---

## API Endpoints

### Основні метрики

| Метод | Endpoint | Опис |
|-------|----------|------|
| GET | `/api/metrics` | Всі метрики портфеля |
| GET | `/api/equity-curve` | Дані для графіку NAV |
| GET | `/api/assets-exposure` | Статистика по парах |
| GET | `/api/trades` | Список угод |

### Charts Endpoints

| Метод | Endpoint | Опис |
|-------|----------|------|
| GET | `/api/charts/alpha-curve` | Накопичена Alpha в часі |
| GET | `/api/charts/drawdown` | Underwater chart (просадки) |
| GET | `/api/charts/rolling-metrics` | Rolling Beta та Correlation |
| GET | `/api/charts/daily-returns` | Щоденний P&L |
| GET | `/api/charts/rolling-win-rate` | Win Rate за ковзаючим вікном |
| GET | `/api/charts/r-multiple-distribution` | Розподіл R-Multiple по угодах |
| GET | `/api/charts/risk-adjusted-comparison` | Sharpe/Sortino порівняння |
| GET | `/api/charts/nav-history` | Історія NAV |
| GET | `/api/charts/rolling-information-ratio` | Rolling IR |
| GET | `/api/charts/expected-vs-actual-return` | CAPM vs Actual |
| GET | `/api/charts/comparative-drawdown` | Portfolio vs BTC drawdown |
| GET | `/api/charts/nav-vs-high-watermark` | NAV та HWM |
| GET | `/api/charts/rolling-tracking-error` | Rolling TE |

**Query Parameters (для всіх chart endpoints):**
- `type` — фільтр по типу угоди (Futures, Spot)
- `style` — фільтр по стилю (Scalp, Intraday, Swing)
- `direction` — фільтр по напрямку (Long, Short)
- `status` — фільтр по статусу (Closed, Open)
- `pair` — фільтр по торговій парі
- `date_from`, `date_to` — діапазон дат
- `window` — розмір вікна для rolling метрик (default: 20)

---

# Частина II: Метрики портфеля

## Базові метрики NAV

### 1. Net Asset Value (NAV)

**Визначення:** Чиста вартість активів портфеля — ключовий показник для оцінки інвестиційної ефективності згідно GIPS® (Global Investment Performance Standards). NAV відображає поточну ринкову вартість усіх позицій з урахуванням реалізованих та нереалізованих прибутків/збитків.

**Формула:**
$$NAV_t = \text{Initial Capital} + \sum_{i=0}^{t} \text{Realized P\&L}_i + \sum_{j} \text{Unrealized P\&L}_j$$

**Код:**
```python
daily_profits['cumulative_profit'] = daily_profits['daily_profit'].cumsum()
daily_profits['nav'] = initial_balance + daily_profits['cumulative_profit']
```

**Інтерпретація:**
| Умова | Значення |
|-------|----------|
| NAV > Initial Balance | Портфель у прибутку |
| NAV = Initial Balance | Беззбитковий стан |
| NAV < Initial Balance | Портфель у збитку |

**Практичне застосування:**
- База для розрахунку всіх return-based метрик
- Порівняння з High Watermark для оцінки просадки
- Моніторинг динаміки зростання капіталу

---

### 2. Portfolio Return (%)

**Визначення:** Відсоткова дохідність портфеля від початку торгівлі.

**Формула:**
$$R_p = \frac{NAV_{current} - NAV_{start}}{NAV_{start}} \times 100\%$$

**Приклад:** 
- Initial: $100,000
- Current: $150,000
- Return: $(150000 - 100000) / 100000 \times 100 = 50\%$

---

### 3. High Watermark (HWM)

**Визначення:** Історичний максимум чистої вартості активів (NAV) портфеля. Згідно з індустріальним стандартом хедж-фондів, HWM використовується для розрахунку performance fee — менеджер отримує премію тільки за нові максимуми прибутковості.

**Формула:**
$$HWM = \max(NAV_0, NAV_1, NAV_2, \dots, NAV_t)$$

**Код:**
```python
high_watermark = nav_df['nav'].expanding(min_periods=1).max()
```

**Інтерпретація:**
| Умова | Значення |
|-------|----------|
| NAV = HWM | Портфель на історичному максимумі |
| NAV < HWM | Портфель у просадці (різниця = поточний drawdown) |

**Практичне застосування:**
- Розрахунок поточної просадки: `Current DD = (NAV - HWM) / HWM × 100%`
- Performance fee calculation у хедж-фондах
- Психологічний benchmark для трейдера

---

### 4. Total Profit (Realized P&L)

**Визначення:** Сукупний реалізований прибуток або збиток від усіх закритих позицій. Згідно з GIPS® (Global Investment Performance Standards), реалізований P&L враховує тільки фактично закриті угоди та відображає грошовий результат торгової діяльності.

**Формула:**
$$\text{Total P\&L} = \sum_{i=1}^{n} \text{Realized Profit/Loss}_i = \sum_{i=1}^{n} [(\text{Exit Price}_i - \text{Entry Price}_i) \times \text{Position Size}_i - \text{Fees}_i]$$

**Інтерпретація:**
| Значення | Опис |
|----------|------|
| Позитивне | Чистий прибуток від торгівлі |
| Нульове | Беззбитковий результат |
| Негативне | Чистий збиток від торгівлі |

---

## Бенчмарк та Excess Return

### 5. Benchmark Performance (BTC)

**Визначення:** Еталон ефективності. Показує, скільки заробив би інвестор, просто купивши BTC на початку періоду (HODL стратегія).

**Формула:**
$$R_{BTC} = \frac{Price_{BTC, end} - Price_{BTC, start}}{Price_{BTC, start}} \times 100\%$$

**Нормалізація для візуалізації:**
```python
# Масштабування BTC до початкового капіталу портфеля
benchmark_df['benchmark_nav'] = benchmark_df['price'] / benchmark_start * initial_balance
```

**Джерело даних:** Binance API через ccxt з локальним кешуванням у `btc_cache.csv`.

---

### 6. Excess Return (Alpha, α)

**Визначення:** Надлишкова дохідність портфеля понад дохідність бенчмарку (BTC). У портфельній теорії Марковіца та CAPM, Alpha представляє "чисту" додану вартість активного управління — прибуток, що не пояснюється ринковим ризиком.

**Формула (Jensen's Alpha simplified):**
$$\alpha = R_p - R_\beta$$

*де:*
- $R_p$ = Portfolio Return
- $R_\beta$ = Benchmark Return (BTC)

**Інтерпретація (за Jensen, 1968):**
| Значення | Інтерпретація |
|----------|---------------|
| α > 0 | Стратегія генерує надлишкову дохідність — активне управління виправдане |
| α = 0 | Результат відповідає пасивній стратегії HODL |
| α < 0 | Стратегія знищує вартість — краще було б тримати бенчмарк |

**Приклад:**
- Portfolio Return: +50%
- BTC Return: +30%
- Alpha: +20% (стратегія заробила на 20% більше за ринок)

**Джерело:** Jensen M. (1968) "The Performance of Mutual Funds", Journal of Finance

---

## Метрики просадок

### 7. Maximum Drawdown (MDD)

**Визначення:** Найбільше відносне падіння вартості портфеля від історичного піку до наступного мінімуму. Згідно CFA Institute та GIPS®, MDD є критичною метрикою ризику, що показує максимальні потенційні втрати та "tail risk" стратегії.

**Формула:**
1. **Running Peak:** $Peak_t = \max(NAV_0, NAV_1, \dots, NAV_t)$
2. **Drawdown:** $DD_t = \frac{NAV_t - Peak_t}{Peak_t}$
3. **Max Drawdown:** $MDD = \min(DD_0, DD_1, \dots, DD_{now})$

**Код:**
```python
peak = nav_series.expanding(min_periods=1).max()
drawdown = (nav_series - peak) / peak
max_dd = drawdown.min()

# Recovery Days - час відновлення до нового піку
dd_end_idx = drawdown.idxmin()  # Точка максимальної просадки
recovery_mask = drawdown.loc[dd_end_idx:] >= 0
if recovery_mask.any():
    recovery_idx = recovery_mask.idxmax()
    recovery_days = (recovery_idx - dd_end_idx).days
else:
    recovery_days = -1  # Ще не відновились
```

**Інтерпретація (за Burke, 1994):**
| MDD | Рівень ризику |
|-----|---------------|
| 0% до -10% | Консервативна стратегія з низьким ризиком |
| -10% до -20% | Помірний ризик |
| -20% до -30% | Агресивна стратегія |
| > -30% | Високий ризик — потенційно катастрофічні втрати |

**Джерело:** Magdon-Ismail M., Atiya A. (2004) "Maximum Drawdown", Risk Magazine

---

### 8. Drawdown Outperformance

**Визначення:** Різниця між максимальною просадкою портфеля та бенчмарку (BTC). Показує наскільки ефективно стратегія захищає капітал під час ринкових падінь.

**Формула:**
$$DD_{outperform} = MDD_{portfolio} - MDD_{BTC}$$

**Чому від'ємні віднімаємо:** MDD завжди від'ємні значення. Приклад:
- Portfolio MDD: -10%
- BTC MDD: -40%
- Outperformance: $-10\% - (-40\%) = +30\%$

**Інтерпретація:**
| Значення | Інтерпретація |
|----------|---------------|
| > 0 | Портфель стабільніший за BTC — краще управління ризиком |
| = 0 | Аналогічний рівень просадок |
| < 0 | Портфель просідає глибше за BTC — вищий ризик |

---

## Ризик-метрики

### 9. Beta (β) — Systematic Risk

**Визначення:** Міра систематичного (ринкового) ризику з Capital Asset Pricing Model (CAPM). Beta показує чутливість портфеля до рухів бенчмарку. Є ключовим параметром для оцінки ринкової експозиції та очікуваної дохідності згідно теорії Sharpe-Lintner.

**Формула:**
$$\beta = \frac{Cov(R_p, R_\beta)}{Var(R_\beta)}$$

*де:*
- $R_p$ — щоденні returns портфеля
- $R_\beta$ — щоденні returns BTC
- $Cov$ — коваріація
- $Var$ — дисперсія

**Код:**
```python
covariance = aligned['portfolio'].cov(aligned['benchmark'])
variance = aligned['benchmark'].var()
beta = covariance / variance
```

**Інтерпретація (за CAPM):**
| Beta | Характеристика | Приклад |
|------|----------------|---------|
| β = 1.0 | Портфель рухається синхронно з ринком | BTC +10% → Portfolio +10% |
| β > 1.0 | Агресивна стратегія — підсилює ринкові рухи | β=1.5: BTC +10% → Portfolio +15% |
| β < 1.0 | Консервативна стратегія — згладжує ринкові рухи | β=0.5: BTC +10% → Portfolio +5% |
| β ≈ 0 | Market-neutral стратегія | Незалежність від ринку |
| β < 0 | Контртрендова стратегія (шорт-bias) | BTC +10% → Portfolio -X% |

**Джерело:** Sharpe W. (1964) "Capital Asset Prices", Journal of Finance

---

### 10. Expected Return (CAPM)

**Визначення:** Теоретично очікувана дохідність портфеля на основі Capital Asset Pricing Model. CAPM, розроблена Sharpe (1964) та Lintner (1965), постулює лінійну залежність між очікуваною дохідністю та систематичним ризиком (Beta).

**Формула:**
$$E(R_p) = R_f + \beta \times (R_m - R_f)$$

*де:*
- $R_f$ = Risk-Free Rate (4% річних, US Treasury)
- $R_m$ = Market Return (BTC)
- $\beta$ = Beta портфеля
- $(R_m - R_f)$ = Market Risk Premium

**Приклад:**
- Beta: 1.2
- BTC Return: 30%
- Risk-Free: 4%
- Expected Return: $4\% + 1.2 \times (30\% - 4\%) = 35.2\%$
- Якщо реальний Return 40% → Alpha = 40% - 35.2% = +4.8%

**Інтерпретація:**
| Умова | Значення |
|-------|----------|
| Actual > Expected | Позитивна Alpha — стратегія генерує надлишкову дохідність |
| Actual = Expected | Нульова Alpha — дохідність відповідає прийнятому ризику |
| Actual < Expected | Негативна Alpha — стратегія не компенсує ризик |

**Обмеження CAPM:**
- Передбачає ефективний ринок
- Не враховує інші фактори ризику (size, value, momentum)

**Джерело:** Sharpe W. (1964), Lintner J. (1965) — CAPM originators

---

### 11. Sharpe Ratio

**Визначення:** Класичний показник ефективності з поправкою на ризик, розроблений Нобелівським лауреатом William Sharpe (1966). Вимірює надлишкову дохідність на одиницю загального ризику (волатильності). Є золотим стандартом для порівняння інвестиційних стратегій.

**Формула:**
$$SR = \frac{\overline{R_p} - R_f}{\sigma_p} \times \sqrt{365}$$

*де:*
- $\overline{R_p}$ — середній денний return портфеля
- $R_f$ — безризикова ставка (денна)
- $\sigma_p$ — стандартне відхилення returns (волатильність)
- $\sqrt{365}$ — annualization factor для крипто (24/7/365)

**Код:**
```python
rf_periodic = risk_free_rate / 365
excess_returns = portfolio_returns - rf_periodic
sharpe = (excess_returns.mean() / portfolio_returns.std()) * np.sqrt(365)
```

**Інтерпретація (за Sharpe, 1994):**
| Sharpe Ratio | Оцінка |
|--------------|--------|
| SR < 0 | Дохідність нижча за безризикову ставку — неефективна стратегія |
| 0 < SR < 1 | Субоптимальна risk-adjusted дохідність |
| 1 < SR < 2 | Добрий результат — типовий для професійних фондів |
| 2 < SR < 3 | Відмінний результат — топ-квартиль хедж-фондів |
| SR > 3 | Виняткова ефективність (підозра на overfitting або luck) |

**Обмеження:** Sharpe Ratio карає як за негативну, так і за позитивну волатильність.

**Джерело:** Sharpe W. (1994) "The Sharpe Ratio", Journal of Portfolio Management

---

### 12. Sortino Ratio

**Визначення:** Модифікація Sharpe Ratio, запропонована Frank Sortino (1991), яка враховує тільки downside ризик. На відміну від Sharpe, не карає за позитивну волатильність, що робить його більш релевантним для асиметричних розподілів (криптовалюти, опціонні стратегії).

**Формула:**
$$Sortino = \frac{\overline{R_p} - R_f}{\sigma_d} \times \sqrt{365}$$

**Downside Deviation:**
$$\sigma_d = \sqrt{\frac{\sum_{r_i < 0} r_i^2}{N}}$$

**Код:**
```python
negative_returns = portfolio_returns[portfolio_returns < 0]
downside_deviation = np.sqrt((negative_returns ** 2).mean())
sortino = (excess_returns.mean() / downside_deviation) * np.sqrt(365)

# Edge case: немає негативних returns
if len(negative_returns) == 0:
    sortino = 99.9999  # Математично ∞
```

**Інтерпретація:**
| Sortino Ratio | Оцінка |
|---------------|--------|
| Sortino < 0 | Негативна дохідність з поправкою на downside ризик |
| 0 < Sortino < 1 | Прийнятний рівень ефективності |
| 1 < Sortino < 2 | Добре управління downside ризиком |
| Sortino > 2 | Відмінний захист від просадок |

**Коли використовувати замість Sharpe:**
- Для стратегій з позитивною асиметрією (upside > downside)
- Коли важливий саме захист від втрат, а не загальна волатильність
- Для криптовалют (часті різкі рухи вгору не повинні каратись)

**Джерело:** Sortino F., van der Meer R. (1991) "Downside Risk", Journal of Portfolio Management

---

### 13. Information Ratio (IR)

**Визначення:** Показник ефективності активного управління, що вимірює стабільність генерації Alpha відносно бенчмарку. За визначенням CFA Institute, IR показує наскільки послідовно менеджер перевершує бенчмарк з поправкою на tracking risk.

**Формула:**
$$IR = \frac{\overline{R_p - R_\beta}}{TE} \times \sqrt{365}$$

*де TE (Tracking Error) — волатильність excess returns.*

**Код:**
```python
tracking_diff = aligned['portfolio'] - aligned['benchmark']
mean_diff = tracking_diff.mean()
std_diff = tracking_diff.std()
ir = (mean_diff / std_diff) * np.sqrt(365)
```

**Інтерпретація (за Grinold & Kahn, 1999):**
| Information Ratio | Оцінка |
|-------------------|--------|
| IR < 0 | Систематичне відставання від бенчмарку |
| 0 < IR < 0.5 | Середній рівень активного управління |
| 0.5 < IR < 0.75 | Добрий результат |
| 0.75 < IR < 1.0 | Дуже добрий результат |
| IR > 1.0 | Виняткова ефективність (топ-дециль менеджерів) |

**Зв'язок з іншими метриками:**
$$IR = \frac{Alpha}{Tracking Error}$$

**Джерело:** Grinold R., Kahn R. (1999) "Active Portfolio Management", McGraw-Hill

---

### 14. Tracking Error (TE)

**Визначення:** Волатильність різниці дохідностей портфеля та бенчмарку. За CFA Institute, TE вимірює "активний ризик" — наскільки результати портфеля відхиляються від бенчмарку. Є знаменником у формулі Information Ratio.

**Формула:**
$$TE = \sigma(R_p - R_\beta) \times \sqrt{365} \times 100\%$$

**Код:**
```python
tracking_diff = portfolio_returns - benchmark_returns
te = tracking_diff.std() * np.sqrt(365) * 100
```

**Інтерпретація (за Grinold & Kahn):**
| Tracking Error | Тип стратегії |
|----------------|---------------|
| TE ≈ 0% | Index-tracking стратегія (passive) |
| TE < 5% | Низький активний ризик (enhanced index) |
| 5% < TE < 10% | Помірний активний ризик |
| 10% < TE < 15% | Високий активний ризик |
| TE > 15% | Агресивна активна стратегія |

**Джерело:** CFA Institute, GIPS® Standards

---

## Торгові метрики

### 15. Win Rate (Hit Ratio)

**Визначення:** Відсоток прибуткових угод від загальної кількості закритих позицій. Базова метрика точності торгової системи. 

**Формула:**
$$Win\ Rate = \frac{N_{winning}}{N_{total}} \times 100\%$$

**Код:**
```python
winning_trades = len([t for t in trades if t.profit_amount > 0])
win_rate = (winning_trades / total_trades) * 100

# Важливо: Breakeven угоди (P&L = $0) НЕ вважаються winning
```

**Інтерпретація:**
| Win Rate | Оцінка |
|----------|--------|
| < 40% | Низька точність — потребує високого Reward/Risk |
| 40-50% | Типово для трендових стратегій |
| 50-60% | Добра точність |
| > 60% | Висока точність (типово для mean-reversion) |

**Важливо розуміти:**
- Win Rate 40% може бути прибутковим (якщо Avg Win >> Avg Loss)
- Win Rate 60% може бути збитковим (якщо Avg Loss >> Avg Win)
- Для повної картини аналізуйте разом з Expectancy та Profit Factor

---

### 16. Total R-Multiple

**Визначення:** Сукупний прибуток виражений у одиницях ризику (R), де R = запланований ризик на угоду (стоп-лосс). Концепція популяризована Van Tharp у "Trade Your Way to Financial Freedom". Дозволяє стандартизувати результати незалежно від розміру позицій.

**Формула:**
$$R\text{-}Multiple = \frac{P\&L}{\text{Initial Risk (Stop-Loss)}}$$

$$Total\ R = \sum_{i=1}^{n} R\text{-}Multiple_i$$

**Приклад:**
- Trade P&L: +$500
- Initial Risk: $200
- R-Multiple: $500 / $200 = +2.5R

**Інтерпретація:**
| Total R | Оцінка |
|---------|--------|
| R < 0 | Загальний збиток у одиницях ризику |
| 0 < R < 10 | Слабкий результат |
| 10 < R < 30 | Хороший результат |
| 30 < R < 50 | Дуже хороший результат |
| R > 50 | Відмінний результат |

**Джерело:** Van Tharp (1998) "Trade Your Way to Financial Freedom"

---

# Частина III: Візуалізації та чарти

## Dashboard Charts

Кожна метрика на Dashboard має відповідний чарт, що відкривається у модальному вікні при натисканні на картку метрики.

---

### Alpha Curve Chart

**Метрика:** EXCESS RETURN  
**Тип візуалізації:** Line Chart (AreaChart з градієнтом)  
**Колір:** Зелений (#10b981)

**Що показує:** Накопичену надлишкову дохідність (Alpha) портфеля відносно BTC у часі.

**Інтерпретація графіка:**
| Патерн | Значення |
|--------|----------|
| Висхідний тренд | Послідовне перевершення ринку |
| Низхідний тренд | Систематичне відставання від бенчмарку |
| Флет | Результат близький до пасивного інвестування |
| Волатильність кривої | Стабільність генерації Alpha |

**API Endpoint:** `GET /api/charts/alpha-curve`

**Формула точки:**
$$\alpha_t = \sum_{i=0}^{t} (R_{p,i} - R_{\beta,i})$$

---

### Drawdown Chart (Underwater)

**Метрика:** MAX DRAWDOWN  
**Тип візуалізації:** Composed Chart (Area + Area)  
**Кольори:** Фіолетовий (Portfolio), Сірий (BTC)

**Що показує:** Всі просадки портфеля та бенчмарку відносно їх відповідних High Watermarks у часі.

**Інтерпретація графіка:**
| Елемент | Значення |
|---------|----------|
| Нульова лінія | Портфель на історичному максимумі (HWM) |
| Глибина падіння | Величина просадки |
| Ширина падіння | Тривалість "під водою" до відновлення |
| Порівняння з BTC | Ефективність risk management |

**API Endpoint:** `GET /api/charts/drawdown`

**Reference Line:** Y = 0 (High Watermark level)

---

### Rolling Metrics Chart

**Метрика:** BETA (β)  
**Тип візуалізації:** Composed Chart (Line + Line)  
**Кольори:** Фіолетовий (Beta), Синій (Correlation)

**Що показує:** Динаміку Beta та кореляції портфеля з BTC за ковзаючим вікном (default: 20 періодів).

**Інтерпретація графіка:**
| Патерн | Значення |
|--------|----------|
| Стабільна Beta | Консистентна ринкова експозиція |
| Волатильна Beta | Адаптивна або непослідовна стратегія |
| Beta → 0 | Рух до market-neutral |
| Correlation → 0 | Зростання незалежності від ринку |

**API Endpoint:** `GET /api/charts/rolling-metrics?window=20`

**Параметри:**
- `window` — розмір ковзаючого вікна (default: 20)

---

### Daily Returns Chart

**Метрика:** TOTAL PROFIT  
**Тип візуалізації:** Bar Chart  
**Кольори:** Зелений (прибуток), Червоний (збиток)

**Що показує:** Щоденний реалізований P&L у вигляді стовпчикової діаграми.

**Інтерпретація графіка:**
| Елемент | Значення |
|---------|----------|
| Зелені стовпці | Прибуткові дні |
| Червоні стовпці | Збиткові дні |
| Висота стовпця | Величина P&L |
| Розподіл | Частота прибуткових vs збиткових днів |

**API Endpoint:** `GET /api/charts/daily-returns`

**Практичне застосування:**
- Аналіз розподілу прибутковості в часі
- Ідентифікація патернів (найприбутковіші дні тижня)
- Оцінка волатильності щоденних результатів

---

### Rolling Win Rate Chart

**Метрика:** WIN RATE  
**Тип візуалізації:** Line Chart  
**Колір:** Зелений (#10b981)

**Що показує:** Динаміку Win Rate за ковзаючим вікном.

**Інтерпретація графіка:**
| Патерн | Значення |
|--------|----------|
| Стабільний Win Rate | Надійна торгова система |
| Волатильний Win Rate | Залежність від ринкових умов |
| Тренд вгору | Покращення точності входів |
| Тренд вниз | Погіршення точності |

**API Endpoint:** `GET /api/charts/rolling-win-rate?window=20`

**Reference Line:** Y = 50% (breakeven для системи з R:R = 1:1)

---

### R-Multiple Distribution Chart

**Метрика:** TOTAL R MULTIPLE  
**Тип візуалізації:** Bar Chart  
**Кольори:** Зелений (>0), Червоний (<0)

**Що показує:** Розподіл результатів окремих угод у одиницях ризику (R).

**Інтерпретація графіка:**
| Елемент | Значення |
|---------|----------|
| Зелені стовпці | Прибуткові угоди (+R) |
| Червоні стовпці | Збиткові угоди (-R) |
| Висота стовпця | Кількість угод у bucket |
| Правий хвіст | Великі виграші (важливо для profitability) |
| Форма розподілу | Асиметрія результатів |

**API Endpoint:** `GET /api/charts/r-multiple-distribution`

**Практичне застосування:**
- Оцінка якості управління ризиком
- Аналіз співвідношення великих виграшів до програшів
- Стандартизоване порівняння різних стратегій

---

### Risk-Adjusted Comparison Chart

**Метрика:** SHARPE RATIO / SORTINO RATIO  
**Тип візуалізації:** Bar Chart  
**Колір:** Фіолетовий (#a855f7)

**Що показує:** Порівняння risk-adjusted метрик портфеля з бенчмарком (BTC).

**Особливості:**
- Один чарт для Sharpe, окремий для Sortino (фільтрується по `metricType`)
- Дозволяє візуально порівняти ефективність активного трейдингу vs HODL
- Стовпці: "Portfolio" vs "BTC (HODL)"

**API Endpoint:** `GET /api/charts/risk-adjusted-comparison`

**Інтерпретація:**
| Порівняння | Значення |
|------------|----------|
| Portfolio > BTC | Активна стратегія ефективніша за пасивну |
| Portfolio = BTC | Однакова risk-adjusted ефективність |
| Portfolio < BTC | HODL був би кращим вибором |

---

### NAV History Chart

**Метрика:** CURRENT NAV  
**Тип візуалізації:** Line Chart  
**Колір:** Зелений (#10b981)

**Що показує:** Динаміку чистої вартості активів портфеля у часі.

**Інтерпретація графіка:**
| Елемент | Значення |
|---------|----------|
| Висхідний тренд | Зростання капіталу |
| Волатильність кривої | Ризик стратегії |
| Піки | High Watermarks |
| Останнє значення | Поточний NAV (виводиться над графіком) |

**API Endpoint:** `GET /api/charts/nav-history`

**Форматування Y-осі:** `$Xk` (тисячі доларів)

---

### Rolling Information Ratio Chart

**Метрика:** INFO RATIO  
**Тип візуалізації:** Line Chart  
**Колір:** Синій (#3b82f6)

**Що показує:** Динаміку Information Ratio за ковзаючим вікном (default: 20 періодів).

**Інтерпретація графіка:**
| Патерн | Значення |
|--------|----------|
| Стабільний IR > 0 | Послідовне перевершення ринку |
| Волатильний IR | Результати залежать від ринкових умов |
| IR коливається біля 0 | Немає стабільної Alpha |
| Тренд | Покращення/погіршення skill менеджера |

**API Endpoint:** `GET /api/charts/rolling-information-ratio?window=20`

**Reference Line:** Y = 0

---

### Expected vs Actual Return Chart

**Метрика:** EXP. RETURN  
**Тип візуалізації:** Bar Chart  
**Колір:** Фіолетовий (#a855f7)

**Що показує:** Порівняння теоретично очікуваної дохідності (CAPM) з фактичною дохідністю портфеля.

**Структура:**
- Стовпець 1: "Expected Return" — розрахований за CAPM
- Стовпець 2: "Actual Return" — реальна дохідність портфеля

**API Endpoint:** `GET /api/charts/expected-vs-actual-return`

**Інтерпретація:**
| Порівняння | Значення |
|------------|----------|
| Actual > Expected | Позитивна Jensen's Alpha |
| Actual = Expected | Дохідність відповідає прийнятому ризику |
| Actual < Expected | Негативна Alpha — недостатня компенсація ризику |

---

### Comparative Drawdown Chart

**Метрика:** DD OUTPERFORM  
**Тип візуалізації:** Composed Chart (Line + Line)  
**Кольори:** Фіолетовий (Portfolio), Сірий (BTC)

**Що показує:** Накладені графіки просадок портфеля та BTC для прямого порівняння.

**Інтерпретація графіка:**
| Ситуація | Значення |
|----------|----------|
| Portfolio вище 0, BTC нижче | Захист від падіння ринку |
| Обидва падають синхронно | Висока Beta, немає захисту |
| Portfolio падає глибше | Стратегія підсилює втрати |
| Portfolio швидше відновлюється | Кращий risk management |

**API Endpoint:** `GET /api/charts/comparative-drawdown`

**Reference Line:** Y = 0 (High Watermark)

---

### NAV vs High Watermark Chart

**Метрика:** HIGH WATERMARK  
**Тип візуалізації:** Area Chart з Line overlay  
**Кольори:** Зелена область (NAV), Жовта пунктирна лінія (HWM)

**Що показує:** Поточний NAV відносно історичного максимуму (High Watermark).

**Візуальні елементи:**
- Зелена заливка: NAV у часі
- Жовта пунктирна лінія: Expanding maximum (HWM)
- Статус-індикатор: "At Peak" (зелений) або "In Drawdown" (червоний)

**API Endpoint:** `GET /api/charts/nav-vs-high-watermark`

**Інтерпретація:**
| Візуальний патерн | Значення |
|-------------------|----------|
| NAV торкається HWM | Портфель на піку |
| Відстань між лініями | Величина поточної просадки |
| HWM — горизонтальна лінія | Період без нових максимумів |

---

### Rolling Tracking Error Chart

**Метрика:** TRACKING ERROR  
**Тип візуалізації:** Line Chart  
**Колір:** Оранжевий (#f97316)

**Що показує:** Динаміку Tracking Error за ковзаючим вікном — волатильність excess returns.

**Інтерпретація графіка:**
| Патерн | Значення |
|--------|----------|
| Стабільний TE | Послідовний рівень активності |
| Зростаючий TE | Стратегія стає більш агресивною |
| Спадаючий TE | Конвергенція до бенчмарку |
| Високий TE | Потенційно висока Alpha, але й високий ризик |

**API Endpoint:** `GET /api/charts/rolling-tracking-error?window=20`

**Форматування Y-осі:** Відсотки (%)

---

## Assets Exposure Analysis

### Структура таблиці

**Компонент:** AssetsExposure  
**Дані:** Агрегована статистика по торгових парах

**Колонки таблиці:**
| Колонка | Опис |
|---------|------|
| Pair | Торгова пара (BTC, ETH, тощо) |
| Long | Кількість Long позицій |
| Short | Кількість Short позицій |
| Long P&L | Прибуток з Long позицій |
| Short P&L | Прибуток з Short позицій |
| Total P&L | Сукупний P&L по парі |
| Win Rate | Відсоток прибуткових угод |
| Trades | Загальна кількість угод |

**Практичне застосування (за CFA Institute Portfolio Management):**
- Ідентифікація найприбутковіших інструментів
- Виявлення directional edge (Long vs Short)
- Аналіз концентрації ризику по активах
- Оптимізація розподілу капіталу між парами

**API Endpoint:** `GET /api/assets-exposure`

---

### Pair Concentration Chart

**Тип візуалізації:** Donut Chart (PieChart з innerRadius)  
**Відкривається:** При натисканні на трикутник у правому верхньому куті блоку Assets Exposure

**Що показує:** Візуалізацію концентрації торгової активності по інструментах.

**Теоретична база:** Згідно з Modern Portfolio Theory (Markowitz, 1952), диверсифікація зменшує несистематичний (специфічний) ризик портфеля.

**Візуальні елементи:**
- Розмір сегмента: Частка трейдів по інструменту
- Колір: Унікальний для кожної пари
- Legend: Назва пари + відсоток
- Tooltip: Детальна статистика (trades, long/short, P&L, win rate)

**Оцінка концентрації:**
| Концентрація | Рівень ризику |
|--------------|---------------|
| > 50% в одній парі | Високий idiosyncratic risk |
| 30-50% | Помірна концентрація |
| < 30% | Добра диверсифікація |

**Ризики надмірної концентрації:**
- Специфічні новини по активу можуть критично вплинути на портфель
- Ліквідність одного інструменту може бути обмежена
- Кореляція результатів з одним ринком

**Формули:**
$$Concentration = \frac{\text{Trades in Pair}}{\text{Total Trades}} \times 100\%$$

$$HHI = \sum_{i=1}^{n} share_i^2$$

*де HHI (Herfindahl-Hirschman Index) — міра загальної концентрації*

**Джерело:** Markowitz H. (1952) "Portfolio Selection", Journal of Finance

---

# Частина IV: Технічні деталі

## Edge Cases & Fallback Behavior

### Обробка відсутніх даних

**Недостатньо історії (< 2 дні):**
```python
if len(portfolio_returns) < 2:
    return 0.0  # Неможливо розрахувати метрики волатильності
```

**Відсутність BTC даних:**
```python
# Fallback симуляція з волатильністю криптовалютного ринку
np.random.seed(42)  # Для відтворюваності
initial_price = 40000
returns = np.random.normal(0.001, 0.03, num_days)  # μ=0.1%, σ=3%
prices = initial_price * np.cumprod(1 + returns)
```

**Відсутність угод:**
```python
# Повертаються порожні метрики
return PortfolioMetrics(
    total_profit=0.0,
    nav=initial_balance,
    sharpe_ratio=0.0,
    # ... всі коефіцієнти = 0.0
    risk_level="N/A"
)
```

**30D Rolling метрики при < 30 днях історії:**
```python
days_available = min(30, len(portfolio_returns))
port_30d = portfolio_returns.tail(days_available)  # Використовуємо всі доступні
```

**NaN значення:**
```python
def safe_float(value: float) -> float:
    """Конвертує NaN в 0.0"""
    if pd.isna(value) or np.isinf(value):
        return 0.0
    return float(value)
```

**Нульова волатильність (Sharpe undefined):**
```python
if std_returns == 0:
    return 0.0
```

**Немає негативних returns (Sortino):**
```python
if len(negative_returns) == 0:
    return 99.9999  # Математично ∞, практично дуже високе значення
```

---

## Налаштування

**Файл:** `backend/models.py` → `SettingsModel`

```python
class SettingsModel(BaseModel):
    initial_balance: float = 100000.0  # Стартовий капітал
    risk_free_rate: float = 0.04       # 4% річних (US Treasury)
```

**Параметри chart endpoints:**
| Параметр | Default | Опис |
|----------|---------|------|
| window | 20 | Розмір ковзаючого вікна для rolling метрик |
| type | None | Фільтр по типу угоди (Futures, Spot) |
| style | None | Фільтр по стилю (Scalp, Intraday, Swing) |
| direction | None | Фільтр по напрямку (Long, Short) |
| status | None | Фільтр по статусу (Closed, Open) |
| pair | None | Фільтр по торговій парі |
| date_from | None | Початок періоду |
| date_to | None | Кінець періоду |

---

## Джерела та література

### Академічні джерела

| Автор | Рік | Робота | Застосування |
|-------|-----|--------|--------------|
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

### Професійні стандарти

- **CFA Institute** — Chartered Financial Analyst Program Curriculum
- **GIPS®** — Global Investment Performance Standards
- **CAIA** — Chartered Alternative Investment Analyst

---

## Глосарій термінів

| Термін | Визначення |
|--------|------------|
| **Alpha (α)** | Надлишкова дохідність понад бенчмарк |
| **Beta (β)** | Чутливість до ринкового ризику |
| **Benchmark** | Еталон для порівняння (BTC) |
| **CAPM** | Capital Asset Pricing Model |
| **Drawdown** | Падіння від піку до дна |
| **HWM** | High Watermark — історичний максимум NAV |
| **IR** | Information Ratio — стабільність Alpha |
| **MDD** | Maximum Drawdown — найбільша просадка |
| **NAV** | Net Asset Value — чиста вартість активів |
| **R-Multiple** | Прибуток в одиницях ризику |
| **Sharpe Ratio** | Risk-adjusted return (загальна волатильність) |
| **Sortino Ratio** | Risk-adjusted return (downside волатильність) |
| **TE** | Tracking Error — волатильність excess returns |
| **Win Rate** | Відсоток прибуткових угод |

---

**Версія документації:** 3.0  
**Останнє оновлення:** Лютий 2026  
**Автор:** Fundamental Trading Journal System

