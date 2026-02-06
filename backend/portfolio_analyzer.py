"""
PortfolioAnalyzer - клас для розрахунку інституційних метрик портфеля
"""
import numpy as np
import pandas as pd
from typing import Optional, List, Dict, Tuple
from datetime import date, datetime, timedelta

from .models import (
    Trade, TradeFilters, PortfolioMetrics, EquityCurvePoint, TradeStatus
)
from .btc_data_service import BTCDataService
from .timezone_utils import get_current_datetime_kyiv, datetime_to_kyiv, KYIV_TZ


def ensure_timezone_aware(series: pd.Series, tz=KYIV_TZ) -> pd.Series:
    """
    Helper функція для безпечного перетворення pandas Series дат в timezone-aware.
    
    Якщо дати вже мають timezone - конвертує в потрібний.
    Якщо дати timezone-naive - додає timezone.
    
    Args:
        series: pandas Series з датами
        tz: Timezone для використання (за замовчуванням KYIV_TZ)
        
    Returns:
        Series з timezone-aware датами
    """
    dt_series = pd.to_datetime(series)
    
    # Перевіряємо чи вже є timezone
    if dt_series.dt.tz is None:
        # Дати naive - додаємо timezone
        return dt_series.dt.tz_localize(tz)
    else:
        # Дати вже мають timezone - конвертуємо якщо потрібно
        return dt_series.dt.tz_convert(tz)


def prepare_dataframe_for_json(df: pd.DataFrame) -> pd.DataFrame:
    """
    Підготовка DataFrame для серіалізації в JSON.
    Видаляє timezone info з datetime колонок для сумісності з JSON.
    
    Args:
        df: DataFrame з можливими timezone-aware датами
        
    Returns:
        DataFrame з naive datetime (без timezone info)
    """
    result = df.copy()
    
    # Знаходимо всі datetime колонки
    for col in result.columns:
        if pd.api.types.is_datetime64_any_dtype(result[col]):
            # Якщо колонка має timezone - видаляємо його
            if hasattr(result[col].dtype, 'tz') and result[col].dtype.tz is not None:
                result[col] = result[col].dt.tz_localize(None)
    
    return result


class PortfolioAnalyzer:
    """
    Аналізатор портфеля з розрахунком професійних метрик.
    
    Метрики:
    - NAV (Net Asset Value)
    - Max Drawdown (MDD)
    - Beta (β)
    - Expected Return (CAPM)
    - Information Ratio (IR)
    - Sharpe Ratio
    - Sortino Ratio
    """
    
    def __init__(
        self,
        initial_balance: float = 100000.0,
        risk_free_rate: float = 0.04  # 4% річних
    ):
        """
        Ініціалізація аналізатора.
        
        Args:
            initial_balance: Початковий баланс портфеля
            risk_free_rate: Безризикова ставка (річна)
        """
        self.initial_balance = initial_balance
        self.risk_free_rate = risk_free_rate
        self.btc_service = BTCDataService(cache_file="btc_cache.csv")
    
    def fetch_benchmark_data(
        self,
        start_date: date,
        end_date: Optional[date] = None
    ) -> pd.DataFrame:
        """
        Отримує історичні дані BTC-USDT (використовує fallback симуляцію).
        з Binance через ccxt.
        Використовує кешування для оптимізації.
        
        Args:
            start_date: Початкова дата
            end_date: Кінцева дата (за замовчуванням - сьогодні за київським часом)
            
        Returns:
            DataFrame з цінами BTC (колонки: date, price)
        """
        if end_date is None:
            end_date = get_current_date_kyiv()
        
        return self.btc_service.get_btc_data(start_date, end_date)
    
    def refresh_benchmark_data(self) -> None:
        """
        Примусово оновлює дані бенчмарку до поточної дати.
        Також перевіряє діапазон всіх трейдів у БД і завантажує дані при потребі.
        Викликається після додавання/оновлення трейда.
        """
        from . import database
        
        # Отримуємо діапазон дат всіх трейдів
        df = database.get_all_trades()
        if not df.empty:
            df['date'] = pd.to_datetime(df['date'])
            min_date = df['date'].min().date()
            max_date = df['date'].max().date()
            self.btc_service.force_refresh(check_dates=(min_date, max_date))
        else:
            self.btc_service.force_refresh()
    
    def _calculate_returns(self, values: pd.Series) -> pd.Series:
        """
        Розраховує доходності з серії значень.
        
        Args:
            values: Серія значень
            
        Returns:
            Серія доходностей
        """
        return values.pct_change().dropna()
    
    def _calculate_nav_series(
        self,
        trades_df: pd.DataFrame
    ) -> pd.DataFrame:
        """
        Розраховує серію NAV портфеля (Daily Equity Curve).
        
        Args:
            trades_df: DataFrame з угодами
            
        Returns:
            DataFrame з NAV по датах (безперервний часовий ряд)
        """
        if trades_df.empty:
            return pd.DataFrame(columns=['date', 'nav', 'cumulative_profit'])
        
        # Сортуємо по даті
        df = trades_df.copy()
        df['date'] = ensure_timezone_aware(df['date'])
        
        # Визначаємо діапазон дат (від першої угоди до 'сьогодні' або останньої угоди)
        # Використовуємо київський час
        start_date = df['date'].min().normalize()
        now_kyiv = get_current_datetime_kyiv()
        end_date = max(df['date'].max(), pd.Timestamp(now_kyiv)).normalize()
        
        # Створюємо повний діапазон дат frequency='D' (щоденно)
        full_date_range = pd.date_range(start=start_date, end=end_date, freq='D', tz=KYIV_TZ)
        
        # Групуємо прибутки по датах
        daily_profits = df.groupby(df['date'].dt.normalize())['profit_amount'].sum()
        
        # Переіндексовуємо на повний діапазон дат, заповнюючи дні без угод нулями
        daily_profits_series = daily_profits.reindex(full_date_range, fill_value=0.0)
        
        # Створюємо результуючий DataFrame
        result_df = pd.DataFrame(index=full_date_range)
        result_df['daily_profit'] = daily_profits_series
        result_df.index.name = 'date'
        
        # Розраховуємо кумулятивний прибуток та NAV
        result_df['cumulative_profit'] = result_df['daily_profit'].cumsum()
        result_df['nav'] = self.initial_balance + result_df['cumulative_profit']
        
        return result_df.reset_index()
    
    def calculate_max_drawdown(self, nav_series: pd.Series) -> Tuple[float, int]:
        """
        Розраховує максимальну просадку.
        
        Formula: MDD = min((Value - Peak) / Peak)
        
        Args:
            nav_series: Серія NAV
            
        Returns:
            Tuple (max_drawdown, recovery_days)
        """
        if nav_series.empty or len(nav_series) < 2:
            return 0.0, 0
        
        # Розраховуємо rolling maximum (peak)
        peak = nav_series.expanding(min_periods=1).max()
        
        # Розраховуємо просадку
        drawdown = (nav_series - peak) / peak
        
        max_dd = drawdown.min()
        
        # Знаходимо тривалість відновлення
        if max_dd < 0:
            dd_end_idx = drawdown.idxmin()
            recovery_mask = (drawdown.index > dd_end_idx) & (drawdown >= 0)
            if recovery_mask.any():
                recovery_idx = drawdown[recovery_mask].index[0]
                recovery_days = recovery_idx - dd_end_idx
                if hasattr(recovery_days, 'days'):
                    recovery_days = recovery_days.days
                else:
                    recovery_days = int(recovery_days)
            else:
                recovery_days = -1  # Ще не відновився
        else:
            recovery_days = 0
        
        return float(max_dd), recovery_days
    
    def calculate_beta(
        self,
        portfolio_returns: pd.Series,
        benchmark_returns: pd.Series
    ) -> float:
        """
        Розраховує Beta портфеля відносно бенчмарку.
        
        Formula: β = Cov(Rp, Rb) / Var(Rb)
        
        Args:
            portfolio_returns: Доходності портфеля
            benchmark_returns: Доходності бенчмарку
            
        Returns:
            Beta коефіцієнт
        """
        if len(portfolio_returns) < 2 or len(benchmark_returns) < 2:
            return 0.0
        
        # Вирівнюємо серії
        aligned = pd.DataFrame({
            'portfolio': portfolio_returns,
            'benchmark': benchmark_returns
        }).dropna()
        
        if len(aligned) < 2:
            return 0.0
        
        covariance = aligned['portfolio'].cov(aligned['benchmark'])
        variance = aligned['benchmark'].var()
        
        if variance == 0:
            return 0.0
        
        return float(covariance / variance)
    
    def calculate_expected_return(
        self,
        beta: float,
        benchmark_return: float
    ) -> float:
        """
        Розраховує очікувану доходність за CAPM.
        
        Formula: E[R] = Rf + β × (Rb - Rf)
        
        Args:
            beta: Beta коефіцієнт
            benchmark_return: Доходність бенчмарку
            
        Returns:
            Очікувана доходність
        """
        return self.risk_free_rate + beta * (benchmark_return - self.risk_free_rate)
    
    def calculate_information_ratio(
        self,
        portfolio_returns: pd.Series,
        benchmark_returns: pd.Series,
        periods_per_year: int = 365
    ) -> float:
        """
        Розраховує Information Ratio.
        
        Formula: IR = Mean(Rp - Rb) / StdDev(Rp - Rb)
        
        Інтерпретація:
        - >1.0: Super
        - 0.5-1.0: Good
        - 0.0-0.5: Average
        - <0.0: Poor
        
        Args:
            portfolio_returns: Доходності портфеля
            benchmark_returns: Доходності бенчмарку
            periods_per_year: Кількість періодів на рік
            
        Returns:
            Information Ratio (annualized)
        """
        if len(portfolio_returns) < 2 or len(benchmark_returns) < 2:
            return 0.0
        
        # Вирівнюємо серії
        aligned = pd.DataFrame({
            'portfolio': portfolio_returns,
            'benchmark': benchmark_returns
        }).dropna()
        
        if len(aligned) < 2:
            return 0.0
        
        # Розраховуємо tracking difference
        tracking_diff = aligned['portfolio'] - aligned['benchmark']
        
        mean_diff = tracking_diff.mean()
        std_diff = tracking_diff.std()
        
        if std_diff == 0:
            return 0.0
            
        # Annualize
        ir = (mean_diff / std_diff) * np.sqrt(periods_per_year)
        
        return float(ir)
    
    def calculate_sharpe_ratio(
        self,
        portfolio_returns: pd.Series,
        periods_per_year: int = 365
    ) -> float:
        """
        Розраховує Sharpe Ratio.
        
        Formula: Sharpe = Mean(Rp - Rf) / StdDev(Rp)
        
        Args:
            portfolio_returns: Доходності портфеля
            periods_per_year: Кількість періодів на рік (365 для криптовалют)
            
        Returns:
            Sharpe Ratio (annualized)
        """
        if len(portfolio_returns) < 2:
            return 0.0
        
        # Конвертуємо річну безризикову ставку в періодичну
        rf_periodic = self.risk_free_rate / periods_per_year
        
        excess_returns = portfolio_returns - rf_periodic
        
        mean_excess = excess_returns.mean()
        std_returns = portfolio_returns.std()
        
        if std_returns == 0:
            return 0.0
        
        # Annualize
        sharpe = (mean_excess / std_returns) * np.sqrt(periods_per_year)
        
        return float(sharpe)
    
    def calculate_sortino_ratio(
        self,
        portfolio_returns: pd.Series,
        periods_per_year: int = 365
    ) -> float:
        """
        Розраховує Sortino Ratio.
        
        Formula: Sortino = Mean(Rp - Rf) / DownsideDeviation
        
        Downside Deviation розраховується тільки для негативних доходностей.
        
        Args:
            portfolio_returns: Доходності портфеля
            periods_per_year: Кількість періодів на рік
            
        Returns:
            Sortino Ratio (annualized)
        """
        if len(portfolio_returns) < 2:
            return 0.0
        
        # Конвертуємо річну безризикову ставку в періодичну
        rf_periodic = self.risk_free_rate / periods_per_year
        
        excess_returns = portfolio_returns - rf_periodic
        
        # Downside deviation - тільки негативні доходності
        negative_returns = portfolio_returns[portfolio_returns < 0]
        
        if len(negative_returns) == 0:
            # Немає негативних доходностей - портфель ідеальний
            # Математично це має бути ∞, але для практичності повертаємо дуже високе значення
            return 99.9999 if excess_returns.mean() > 0 else 0.0
        
        downside_deviation = np.sqrt((negative_returns ** 2).mean())
        
        if downside_deviation == 0:
            return 0.0
        
        mean_excess = excess_returns.mean()
        
        # Annualize
        sortino = (mean_excess / downside_deviation) * np.sqrt(periods_per_year)
        
        return float(sortino)
    
    def _interpret_information_ratio(self, ir: float) -> str:
        """
        Інтерпретує значення Information Ratio.
        
        Args:
            ir: Information Ratio
            
        Returns:
            Текстова інтерпретація
        """
        if ir > 1.0:
            return "Super (>1.0)"
        elif ir > 0.5:
            return "Good (0.5-1.0)"
        elif ir > 0.0:
            return "Average (0.0-0.5)"
        else:
            return "Poor (<0.0)"
    
    def _interpret_risk_level(
        self,
        beta: float,
        sortino: float,
        max_dd: float
    ) -> str:
        """
        Визначає рівень ризику портфеля.
        
        Args:
            beta: Beta коефіцієнт
            sortino: Sortino ratio
            max_dd: Максимальна просадка
            
        Returns:
            Рівень ризику
        """
        risk_score = 0
        
        # Beta scoring
        if abs(beta) > 1.5:
            risk_score += 2
        elif abs(beta) > 1.0:
            risk_score += 1
        
        # Sortino scoring (lower is worse)
        if sortino < 0:
            risk_score += 2
        elif sortino < 0.5:
            risk_score += 1
        
        # Max DD scoring
        if max_dd < -0.3:
            risk_score += 2
        elif max_dd < -0.15:
            risk_score += 1
        
        if risk_score >= 4:
            return "High Risk"
        elif risk_score >= 2:
            return "Medium Risk"
        else:
            return "Low Risk"
    
    def calculate_tracking_error(
        self,
        portfolio_returns: pd.Series,
        benchmark_returns: pd.Series,
        periods_per_year: int = 365
    ) -> float:
        """
        Розраховує Tracking Error (волатильність excess return).
        
        Formula: TE = StdDev(Rp - Rb) × √365
        
        Args:
            portfolio_returns: Доходності портфеля
            benchmark_returns: Доходності бенчмарку
            periods_per_year: Кількість періодів на рік
            
        Returns:
            Tracking Error (annualized)
        """
        if len(portfolio_returns) < 2 or len(benchmark_returns) < 2:
            return 0.0
        
        aligned = pd.DataFrame({
            'portfolio': portfolio_returns,
            'benchmark': benchmark_returns
        }).dropna()
        
        if len(aligned) < 2:
            return 0.0
        
        tracking_diff = aligned['portfolio'] - aligned['benchmark']
        te = tracking_diff.std() * np.sqrt(periods_per_year)
        
        return float(te * 100)  # Convert to percentage
    
    def calculate_30d_metrics(
        self,
        portfolio_returns: pd.Series,
        benchmark_returns: pd.Series
    ) -> Dict[str, float]:
        """
        Розраховує 30-денні Rolling метрики.
        Якщо даних менше 30 днів - використовує всі доступні.
        
        Returns:
            Dict з correlation_30d, excess_return_30d_annualized, sharpe_30d, sortino_30d
        """
        # Мінімум 2 дні для розрахунку кореляції
        if len(portfolio_returns) < 2 or len(benchmark_returns) < 2:
            return {
                'correlation_30d': 0.0,
                'excess_return_30d_annualized': 0.0,
                'sharpe_30d': 0.0,
                'sortino_30d': 0.0
            }
        
        # Беремо останні 30 днів (або всі доступні, якщо менше)
        days_available = min(30, len(portfolio_returns))
        port_30d = portfolio_returns.tail(days_available)
        bench_30d = benchmark_returns.tail(days_available)
        
        # Correlation
        correlation = port_30d.corr(bench_30d) if len(port_30d) > 1 else 0.0
        # Replace NaN with 0.0
        if pd.isna(correlation):
            correlation = 0.0
        
        # Excess Return Annualized
        excess_30d = (port_30d - bench_30d).mean() * 365 * 100  # Annualized %
        if pd.isna(excess_30d):
            excess_30d = 0.0
        
        # Sharpe 30D
        sharpe_30d = self.calculate_sharpe_ratio(port_30d, periods_per_year=365)
        if pd.isna(sharpe_30d):
            sharpe_30d = 0.0
        
        # Sortino 30D
        sortino_30d = self.calculate_sortino_ratio(port_30d, periods_per_year=365)
        if pd.isna(sortino_30d):
            sortino_30d = 0.0
        
        return {
            'correlation_30d': round(correlation, 4),
            'excess_return_30d_annualized': round(excess_30d, 2),
            'sharpe_30d': round(sharpe_30d, 4),
            'sortino_30d': round(sortino_30d, 4)
        }
    
    def calculate_metrics(
        self,
        trades: List[Trade],
        filters: Optional[TradeFilters] = None
    ) -> PortfolioMetrics:
        """
        Розраховує всі метрики портфеля.
        
        Args:
            trades: Список угод
            filters: Опціональні фільтри
            
        Returns:
            Об'єкт PortfolioMetrics з усіма метриками
        """
        # Фільтруємо тільки закриті угоди для розрахунків
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades:
            return self._get_empty_metrics()
        
        # Створюємо DataFrame з alias іменами для CSV сумісності
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = ensure_timezone_aware(trades_df['date'])
        trades_df = trades_df.sort_values('date')
        
        # Базові метрики
        total_trades = len(closed_trades)
        winning_trades = len([t for t in closed_trades if t.profit_amount > 0])
        losing_trades = len([t for t in closed_trades if t.profit_amount < 0])
        win_rate = winning_trades / total_trades * 100 if total_trades > 0 else 0
        
        # Прибуток та NAV
        total_profit = trades_df['profit_amount'].sum()
        current_nav = self.initial_balance + total_profit
        portfolio_return = (current_nav - self.initial_balance) / self.initial_balance * 100
        
        # R-метрики
        total_risk = trades_df['risk_amount'].sum()
        total_r = total_profit / total_risk if total_risk > 0 else 0
        average_r = total_r / total_trades if total_trades > 0 else 0
        
        # Розраховуємо NAV серію
        nav_df = self._calculate_nav_series(trades_df)
        
        # Отримуємо бенчмарк дані на основі дат NAV (включаючи дні без торгів)
        if not nav_df.empty:
            # Якщо є фільтр date_from, використовуємо його для бенчмарку
            # Інакше беремо дату першої угоди
            if filters and filters.date_from:
                start_date = filters.date_from
            else:
                start_date = nav_df['date'].min().date()
            
            # Для end_date також враховуємо фільтр
            if filters and filters.date_to:
                end_date = filters.date_to
            else:
                end_date = nav_df['date'].max().date()
            
            benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        else:
            benchmark_df = pd.DataFrame()
        
        if nav_df.empty or benchmark_df.empty:
            # Повертаємо базові метрики без бенчмарку
            return PortfolioMetrics(
                total_trades=total_trades,
                winning_trades=winning_trades,
                losing_trades=losing_trades,
                win_rate=win_rate,
                initial_balance=self.initial_balance,
                current_nav=current_nav,
                total_profit=total_profit,
                portfolio_return=portfolio_return,
                high_watermark=current_nav,
                benchmark_return=0.0,
                excess_return=portfolio_return,
                max_drawdown_portfolio=0.0,
                max_drawdown_benchmark=0.0,
                drawdown_outperformance=0.0,
                beta=0.0,
                expected_return=0.0,
                information_ratio=0.0,
                tracking_error=0.0,
                sharpe_ratio=0.0,
                sortino_ratio=0.0,
                correlation_30d=0.0,
                excess_return_30d_annualized=0.0,
                sharpe_30d=0.0,
                sortino_30d=0.0,
                total_r=total_r,
                average_r=average_r,
                ir_interpretation="N/A",
                risk_level="N/A"
            )
        
        # Бенчмарк метрики
        benchmark_start = benchmark_df['price'].iloc[0]
        benchmark_end = benchmark_df['price'].iloc[-1]
        benchmark_return = (benchmark_end - benchmark_start) / benchmark_start * 100
        
        # Excess Return
        excess_return = portfolio_return - benchmark_return
        
        # Max Drawdown
        max_dd_portfolio, _ = self.calculate_max_drawdown(nav_df['nav'])
        
        benchmark_df['benchmark_nav'] = benchmark_df['price'] / benchmark_start * self.initial_balance
        max_dd_benchmark, _ = self.calculate_max_drawdown(benchmark_df['benchmark_nav'])
        
        # Drawdown Outperformance (позитивне значення = портфель безпечніший)
        # Алгоритм: Portfolio MDD (-10%) - Benchmark MDD (-40%) = +30% Outperformance
        drawdown_outperformance = max_dd_portfolio - max_dd_benchmark
        
        # Об'єднуємо дані для розрахунку кореляційних метрик
        nav_df['date'] = ensure_timezone_aware(nav_df['date'])
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'])
        
        # Конвертуємо дати в naive datetime (без timezone) для merge
        nav_df_for_merge = nav_df.copy()
        benchmark_df_for_merge = benchmark_df.copy()
        nav_df_for_merge['date'] = pd.to_datetime(nav_df_for_merge['date']).dt.tz_localize(None).dt.normalize()
        benchmark_df_for_merge['date'] = pd.to_datetime(benchmark_df_for_merge['date']).dt.tz_localize(None).dt.normalize()
        
        merged = pd.merge(
            nav_df_for_merge[['date', 'nav']],
            benchmark_df_for_merge[['date', 'price']],
            on='date',
            how='inner'
        )
        
        # Розраховуємо returns з merged даних
        if len(merged) < 2:
            portfolio_returns = pd.Series(dtype=float)
            benchmark_returns = pd.Series(dtype=float)
        else:
            portfolio_returns = self._calculate_returns(merged['nav'])
            benchmark_returns = self._calculate_returns(merged['price'])
        
        # Beta
        beta = self.calculate_beta(portfolio_returns, benchmark_returns)
        
        # Expected Return (CAPM)
        expected_return = self.calculate_expected_return(beta, benchmark_return / 100)
        
        # Information Ratio
        information_ratio = self.calculate_information_ratio(
            portfolio_returns, benchmark_returns
        )
        
        # Sharpe Ratio
        sharpe_ratio = self.calculate_sharpe_ratio(portfolio_returns)
        
        # Sortino Ratio
        sortino_ratio = self.calculate_sortino_ratio(portfolio_returns)
        
        # Tracking Error
        tracking_error = self.calculate_tracking_error(portfolio_returns, benchmark_returns)
        
        # High Watermark
        high_watermark = nav_df['nav'].max()
        
        # 30D Rolling Metrics
        metrics_30d = self.calculate_30d_metrics(portfolio_returns, benchmark_returns)
        
        # Інтерпретації
        ir_interpretation = self._interpret_information_ratio(information_ratio)
        risk_level = self._interpret_risk_level(beta, sortino_ratio, max_dd_portfolio)
        
        # Clean NaN values before returning
        def safe_float(val, default=0.0):
            if val is None or pd.isna(val):
                return default
            try:
                return float(val)
            except (ValueError, TypeError):
                return default
        
        return PortfolioMetrics(
            total_trades=total_trades,
            winning_trades=winning_trades,
            losing_trades=losing_trades,
            win_rate=round(win_rate, 2),
            initial_balance=self.initial_balance,
            current_nav=round(current_nav, 2),
            total_profit=round(total_profit, 2),
            portfolio_return=round(portfolio_return, 2),
            high_watermark=round(high_watermark, 2),
            benchmark_return=round(safe_float(benchmark_return), 2),
            excess_return=round(safe_float(excess_return), 2),
            max_drawdown_portfolio=round(safe_float(max_dd_portfolio * 100), 2),
            max_drawdown_benchmark=round(safe_float(max_dd_benchmark * 100), 2),
            drawdown_outperformance=round(safe_float(drawdown_outperformance * 100), 2),
            beta=round(safe_float(beta), 4),
            expected_return=round(safe_float(expected_return * 100), 2),
            information_ratio=round(safe_float(information_ratio), 4),
            tracking_error=round(safe_float(tracking_error), 2),
            sharpe_ratio=round(safe_float(sharpe_ratio), 4),
            sortino_ratio=round(safe_float(sortino_ratio), 4),
            correlation_30d=safe_float(metrics_30d['correlation_30d']),
            excess_return_30d_annualized=safe_float(metrics_30d['excess_return_30d_annualized']),
            sharpe_30d=safe_float(metrics_30d['sharpe_30d']),
            sortino_30d=safe_float(metrics_30d['sortino_30d']),
            total_r=round(safe_float(total_r), 2),
            average_r=round(safe_float(average_r), 4),
            ir_interpretation=ir_interpretation,
            risk_level=risk_level
        )
    
    def _get_empty_metrics(self) -> PortfolioMetrics:
        """
        Повертає порожні метрики для випадку без угод.
        
        Returns:
            Порожні метрики
        """
        return PortfolioMetrics(
            total_trades=0,
            winning_trades=0,
            losing_trades=0,
            win_rate=0.0,
            initial_balance=self.initial_balance,
            current_nav=self.initial_balance,
            total_profit=0.0,
            portfolio_return=0.0,
            high_watermark=self.initial_balance,
            benchmark_return=0.0,
            excess_return=0.0,
            max_drawdown_portfolio=0.0,
            max_drawdown_benchmark=0.0,
            drawdown_outperformance=0.0,
            beta=0.0,
            expected_return=0.0,
            information_ratio=0.0,
            tracking_error=0.0,
            sharpe_ratio=0.0,
            sortino_ratio=0.0,
            correlation_30d=0.0,
            excess_return_30d_annualized=0.0,
            sharpe_30d=0.0,
            sortino_30d=0.0,
            total_r=0.0,
            average_r=0.0,
            ir_interpretation="N/A",
            risk_level="N/A"
        )
    
    def get_equity_curve(
        self,
        trades: List[Trade]
    ) -> List[EquityCurvePoint]:
        """
        Генерує дані для графіка кривої капіталу.
        
        Args:
            trades: Список угод
            
        Returns:
            Список точок кривої капіталу
        """
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades:
            return []
        
        # Створюємо DataFrame з alias іменами
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = ensure_timezone_aware(trades_df['date'])
        trades_df = trades_df.sort_values('date')
        
        # NAV серія
        nav_df = self._calculate_nav_series(trades_df)
        
        if nav_df.empty:
            return []
        
        # Бенчмарк дані
        start_date = nav_df['date'].min().date()
        end_date = nav_df['date'].max().date()
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty:
            return []
        
        # Нормалізуємо бенчмарк до початкового балансу
        benchmark_start = benchmark_df['price'].iloc[0]
        benchmark_df['benchmark_nav'] = benchmark_df['price'] / benchmark_start * self.initial_balance
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'])
        
        # Об'єднуємо
        nav_df['date'] = ensure_timezone_aware(nav_df['date'])
        merged = pd.merge(
            nav_df[['date', 'nav']],
            benchmark_df[['date', 'benchmark_nav']],
            on='date',
            how='outer'
        ).sort_values('date')
        
        # Заповнюємо пропуски
        merged['nav'] = merged['nav'].ffill().fillna(self.initial_balance)
        merged['benchmark_nav'] = merged['benchmark_nav'].ffill().fillna(self.initial_balance)
        
        # Розраховуємо drawdowns
        merged['portfolio_peak'] = merged['nav'].expanding().max()
        merged['portfolio_drawdown'] = (merged['nav'] - merged['portfolio_peak']) / merged['portfolio_peak'] * 100
        
        merged['benchmark_peak'] = merged['benchmark_nav'].expanding().max()
        merged['benchmark_drawdown'] = (merged['benchmark_nav'] - merged['benchmark_peak']) / merged['benchmark_peak'] * 100
        
        # Створюємо список точок
        equity_curve = []
        for _, row in merged.iterrows():
            equity_curve.append(EquityCurvePoint(
                date=row['date'].date(),
                portfolio_nav=round(row['nav'], 2),
                benchmark_nav=round(row['benchmark_nav'], 2),
                portfolio_drawdown=round(row['portfolio_drawdown'], 2),
                benchmark_drawdown=round(row['benchmark_drawdown'], 2)
            ))
        
        return equity_curve

    def get_assets_exposure(
        self,
        trades: List[Trade]
    ) -> List[Dict]:
        """
        Розраховує статистику по кожній парі (Long/Short exposure).
        
        Args:
            trades: Список угод
            
        Returns:
            Список словників з статистикою по парах
        """
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades:
            return []
        
        # Створюємо DataFrame
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        
        # Групуємо по парах
        exposure_data = []
        
        for pair in trades_df['pair'].unique():
            pair_trades = trades_df[trades_df['pair'] == pair]
            
            long_trades = pair_trades[pair_trades['direction'] == 'Long']
            short_trades = pair_trades[pair_trades['direction'] == 'Short']
            
            long_count = len(long_trades)
            short_count = len(short_trades)
            
            long_profit = long_trades['profit_amount'].sum() if long_count > 0 else 0.0
            short_profit = short_trades['profit_amount'].sum() if short_count > 0 else 0.0
            
            total_profit = long_profit + short_profit
            total_trades_pair = long_count + short_count
            
            winning_trades_pair = len(pair_trades[pair_trades['profit_amount'] > 0])
            win_rate = (winning_trades_pair / total_trades_pair * 100) if total_trades_pair > 0 else 0.0
            
            exposure_data.append({
                'pair': pair,
                'long_count': long_count,
                'short_count': short_count,
                'long_profit': round(long_profit, 2),
                'short_profit': round(short_profit, 2),
                'total_profit': round(total_profit, 2),
                'win_rate': round(win_rate, 2),
                'total_trades': total_trades_pair
            })
        
        # Сортуємо по загальному прибутку
        exposure_data.sort(key=lambda x: x['total_profit'], reverse=True)
        
        return exposure_data

    def get_alpha_curve(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Генерує криву накопиченої альфи (Excess Return).
        
        Args:
            trades: Список угод
            
        Returns:
            Список точок AlphaCurvePoint
        """
        from .models import AlphaCurvePoint
        
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = ensure_timezone_aware(trades_df['date'])
        trades_df = trades_df.sort_values('date')
        
        # NAV серія
        nav_df = self._calculate_nav_series(trades_df)
        
        if nav_df.empty:
            return []
        
        # Бенчмарк дані
        start_date = nav_df['date'].min().date()
        end_date = nav_df['date'].max().date()
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty:
            return []
        
        # Нормалізуємо бенчмарк
        benchmark_start = benchmark_df['price'].iloc[0]
        benchmark_df['benchmark_nav'] = benchmark_df['price'] / benchmark_start * self.initial_balance
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'])
        
        # Об'єднуємо
        nav_df['date'] = ensure_timezone_aware(nav_df['date'])
        merged = pd.merge(
            nav_df[['date', 'nav']],
            benchmark_df[['date', 'benchmark_nav']],
            on='date',
            how='outer'
        ).sort_values('date')
        
        merged['nav'] = merged['nav'].ffill().fillna(self.initial_balance)
        merged['benchmark_nav'] = merged['benchmark_nav'].ffill().fillna(self.initial_balance)
        
        # Розраховуємо returns
        merged['portfolio_return_pct'] = ((merged['nav'] - self.initial_balance) / self.initial_balance) * 100
        merged['benchmark_return_pct'] = ((merged['benchmark_nav'] - self.initial_balance) / self.initial_balance) * 100
        
        # Excess Return (Alpha)
        merged['cumulative_alpha'] = merged['portfolio_return_pct'] - merged['benchmark_return_pct']
        
        # Підготовка для JSON серіалізації
        merged = prepare_dataframe_for_json(merged)
        
        # Створюємо список точок
        alpha_curve = []
        for _, row in merged.iterrows():
            alpha_curve.append(AlphaCurvePoint(
                curve_date=row['date'].date(),
                cumulative_alpha=round(row['cumulative_alpha'], 2)
            ))
        
        return alpha_curve
    
    def get_drawdown_chart(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Генерує underwater chart (графік просадок).
        
        Args:
            trades: Список угод
            
        Returns:
            Список точок DrawdownPoint
        """
        from .models import DrawdownPoint
        
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = ensure_timezone_aware(trades_df['date'])
        trades_df = trades_df.sort_values('date')
        
        # NAV серія
        nav_df = self._calculate_nav_series(trades_df)
        
        if nav_df.empty:
            return []
        
        # Бенчмарк дані
        start_date = nav_df['date'].min().date()
        end_date = nav_df['date'].max().date()
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty:
            return []
        
        # Нормалізуємо бенчмарк
        benchmark_start = benchmark_df['price'].iloc[0]
        benchmark_df['benchmark_nav'] = benchmark_df['price'] / benchmark_start * self.initial_balance
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'])
        
        # Об'єднуємо
        nav_df['date'] = ensure_timezone_aware(nav_df['date'])
        merged = pd.merge(
            nav_df[['date', 'nav']],
            benchmark_df[['date', 'benchmark_nav']],
            on='date',
            how='outer'
        ).sort_values('date')
        
        merged['nav'] = merged['nav'].ffill().fillna(self.initial_balance)
        merged['benchmark_nav'] = merged['benchmark_nav'].ffill().fillna(self.initial_balance)
        
        # Розраховуємо drawdowns
        merged['portfolio_peak'] = merged['nav'].expanding().max()
        merged['portfolio_drawdown'] = (merged['nav'] - merged['portfolio_peak']) / merged['portfolio_peak'] * 100
        
        merged['benchmark_peak'] = merged['benchmark_nav'].expanding().max()
        merged['benchmark_drawdown'] = (merged['benchmark_nav'] - merged['benchmark_peak']) / merged['benchmark_peak'] * 100
        
        # Підготовка для JSON серіалізації
        merged = prepare_dataframe_for_json(merged)
        
        # Створюємо список точок
        drawdown_chart = []
        for _, row in merged.iterrows():
            drawdown_chart.append(DrawdownPoint(
                curve_date=row['date'].date(),
                portfolio_drawdown=round(row['portfolio_drawdown'], 2),
                benchmark_drawdown=round(row['benchmark_drawdown'], 2)
            ))
        
        return drawdown_chart
    
    def get_rolling_metrics(
        self,
        trades: List[Trade],
        window: int = 30
    ) -> List:
        """
        Генерує ковзні метрики (Rolling Beta, Correlation, Sharpe).
        
        Args:
            trades: Список угод
            window: Розмір вікна (днів)
            
        Returns:
            Список точок RollingMetricsPoint
        """
        from .models import RollingMetricsPoint
        
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = pd.to_datetime(trades_df['date']).dt.tz_localize(KYIV_TZ)
        trades_df = trades_df.sort_values('date')
        
        # NAV серія
        nav_df = self._calculate_nav_series(trades_df)
        
        if nav_df.empty:
            return []
        
        # Бенчмарк дані
        start_date = nav_df['date'].min().date()
        end_date = nav_df['date'].max().date()
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty:
            return []
        
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'], KYIV_TZ)
        
        # Об'єднуємо - нормалізуємо дати до date без часу
        nav_df['date'] = ensure_timezone_aware(nav_df['date'], KYIV_TZ)
        nav_df['date_only'] = nav_df['date'].dt.normalize()
        benchmark_df['date_only'] = benchmark_df['date'].dt.normalize()
        
        merged = pd.merge(
            nav_df[['date_only', 'nav']],
            benchmark_df[['date_only', 'price']],
            on='date_only',
            how='inner'
        ).sort_values('date_only')
        
        merged.rename(columns={'date_only': 'date'}, inplace=True)
        
        # Адаптуємо window до реального діапазону даних
        # Використовуємо 50% від доступних даних або заданий window (що менше)
        actual_window = min(window, max(5, len(merged) // 2))
        
        if len(merged) < 2 or actual_window < 2:
            return []
        
        # Розраховуємо returns
        merged['portfolio_return'] = merged['nav'].pct_change()
        merged['benchmark_return'] = merged['price'].pct_change()
        
        # Rolling метрики з адаптованим window
        merged['rolling_beta'] = merged['portfolio_return'].rolling(actual_window).cov(
            merged['benchmark_return']
        ) / merged['benchmark_return'].rolling(actual_window).var()
        
        merged['rolling_correlation'] = merged['portfolio_return'].rolling(actual_window).corr(
            merged['benchmark_return']
        )
        
        # Rolling Sharpe (annualized)
        rf_daily = self.risk_free_rate / 365
        merged['excess_return'] = merged['portfolio_return'] - rf_daily
        merged['rolling_sharpe'] = (
            merged['excess_return'].rolling(actual_window).mean() / 
            merged['portfolio_return'].rolling(actual_window).std()
        ) * np.sqrt(365)
        
        # Підготовка для JSON серіалізації
        merged = prepare_dataframe_for_json(merged)
        
        # Створюємо список точок
        rolling_metrics = []
        for _, row in merged.iterrows():
            if pd.notna(row['rolling_beta']):  # Пропускаємо перші window днів
                rolling_metrics.append(RollingMetricsPoint(
                    curve_date=row['date'].date(),
                    rolling_beta=round(float(row['rolling_beta']), 4) if pd.notna(row['rolling_beta']) else None,
                    rolling_correlation=round(float(row['rolling_correlation']), 4) if pd.notna(row['rolling_correlation']) else None,
                    rolling_sharpe=round(float(row['rolling_sharpe']), 4) if pd.notna(row['rolling_sharpe']) else None
                ))
        
        return rolling_metrics
    
    def get_daily_returns(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Генерує графік денних returns (Volatility Chart).
        
        Args:
            trades: Список угод
            
        Returns:
            Список точок DailyReturnPoint
        """
        from .models import DailyReturnPoint
        
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = pd.to_datetime(trades_df['date']).dt.tz_localize(KYIV_TZ)
        trades_df = trades_df.sort_values('date')
        
        # NAV серія
        nav_df = self._calculate_nav_series(trades_df)
        
        if nav_df.empty:
            return []
        
        # Бенчмарк дані
        start_date = nav_df['date'].min().date()
        end_date = nav_df['date'].max().date()
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty:
            return []
        
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'], KYIV_TZ)
        
        # Об'єднуємо - нормалізуємо дати до date без часу
        nav_df['date'] = ensure_timezone_aware(nav_df['date'], KYIV_TZ)
        nav_df['date_only'] = nav_df['date'].dt.normalize()
        benchmark_df['date_only'] = benchmark_df['date'].dt.normalize()
        
        merged = pd.merge(
            nav_df[['date_only', 'nav']],
            benchmark_df[['date_only', 'price']],
            on='date_only',
            how='inner'
        ).sort_values('date_only')
        
        merged.rename(columns={'date_only': 'date'}, inplace=True)
        
        # Розраховуємо денні returns
        merged['portfolio_return'] = merged['nav'].pct_change() * 100  # У відсотках
        merged['benchmark_return'] = merged['price'].pct_change() * 100
        
        # Підготовка для JSON серіалізації
        merged = prepare_dataframe_for_json(merged)
        
        # Створюємо список точок (пропускаємо перший день)
        daily_returns = []
        for _, row in merged.iloc[1:].iterrows():
            daily_returns.append(DailyReturnPoint(
                curve_date=row['date'].date(),
                portfolio_return=round(float(row['portfolio_return']), 2) if pd.notna(row['portfolio_return']) else 0.0,
                benchmark_return=round(float(row['benchmark_return']), 2) if pd.notna(row['benchmark_return']) else 0.0
            ))
        
        return daily_returns
    
    def get_rolling_win_rate(
        self,
        trades: List[Trade],
        window: int = 20
    ) -> List:
        """
        Генерує Rolling Win Rate Chart.
        
        Args:
            trades: Список угод
            window: Розмір вікна (кількість трейдів)
            
        Returns:
            Список точок RollingWinRatePoint
        """
        from .models import RollingWinRatePoint
        
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE
        ]
        
        if not closed_trades or len(closed_trades) < window:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = ensure_timezone_aware(trades_df['date'])
        trades_df = trades_df.sort_values('date')
        trades_df['is_win'] = trades_df['profit_amount'] > 0
        
        # Підготовка для JSON серіалізації
        trades_df = prepare_dataframe_for_json(trades_df)
        
        rolling_win_rate = []
        
        for i in range(window - 1, len(trades_df)):
            window_trades = trades_df.iloc[max(0, i - window + 1):i + 1]
            wins = window_trades['is_win'].sum()
            total = len(window_trades)
            win_rate = (wins / total * 100) if total > 0 else 0
            
            rolling_win_rate.append(RollingWinRatePoint(
                curve_date=window_trades.iloc[-1]['date'].date(),
                win_rate=round(float(win_rate), 2),
                winning_trades=int(wins),
                total_trades=int(total)
            ))
        
        return rolling_win_rate
    
    def get_r_multiple_distribution(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Генерує R-Multiple Distribution (гістограма).
        
        Args:
            trades: Список угод
            
        Returns:
            Список RMultipleDistribution
        """
        from .models import RMultipleDistribution
        
        closed_trades = [
            t for t in trades 
            if t.status != TradeStatus.ACTIVE and t.risk_amount > 0
        ]
        
        if not closed_trades:
            return []
        
        # Розраховуємо R для кожного трейда
        r_multiples = []
        for t in closed_trades:
            r_value = t.profit_amount / t.risk_amount
            r_multiples.append(r_value)
        
        # Створюємо bucket'и
        buckets = [
            ('<-3R', lambda x: x < -3),
            ('-3R to -2R', lambda x: -3 <= x < -2),
            ('-2R to -1R', lambda x: -2 <= x < -1),
            ('-1R to 0R', lambda x: -1 <= x < 0),
            ('0R to 1R', lambda x: 0 <= x < 1),
            ('1R to 2R', lambda x: 1 <= x < 2),
            ('2R to 3R', lambda x: 2 <= x < 3),
            ('>3R', lambda x: x >= 3)
        ]
        
        distribution = []
        total = len(r_multiples)
        
        for bucket_name, condition in buckets:
            count = sum(1 for r in r_multiples if condition(r))
            percentage = (count / total * 100) if total > 0 else 0
            
            if count > 0:  # Показуємо тільки непусті bucket'и
                distribution.append(RMultipleDistribution(
                    r_bucket=bucket_name,
                    count=count,
                    percentage=round(percentage, 2)
                ))
        
        return distribution
    
    def get_risk_adjusted_comparison(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Генерує порівняння Sharpe/Sortino для портфеля vs BTC.
        
        Args:
            trades: Список угод
            
        Returns:
            Список RiskAdjustedComparison
        """
        from .models import RiskAdjustedComparison
        
        # Розраховуємо метрики для портфеля
        metrics = self.calculate_metrics(trades)
        
        # Розраховуємо метрики для BTC
        closed_trades = [t for t in trades if t.status != TradeStatus.ACTIVE]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = ensure_timezone_aware(trades_df['date'])
        
        start_date = trades_df['date'].min().date()
        end_date = trades_df['date'].max().date()
        
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty or len(benchmark_df) < 2:
            return []
        
        # BTC returns
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'], KYIV_TZ)
        benchmark_df = benchmark_df.sort_values('date')
        benchmark_df['return'] = benchmark_df['price'].pct_change()
        
        btc_returns = benchmark_df['return'].dropna()
        
        if len(btc_returns) < 2:
            return []
        
        # BTC Sharpe
        rf_daily = self.risk_free_rate / 365
        btc_excess = btc_returns - rf_daily
        btc_sharpe = (btc_excess.mean() / btc_returns.std()) * np.sqrt(365) if btc_returns.std() > 0 else 0
        
        # BTC Sortino
        downside_returns = btc_returns[btc_returns < 0]
        btc_downside_std = downside_returns.std() if len(downside_returns) > 0 else 0
        btc_sortino = (btc_excess.mean() / btc_downside_std) * np.sqrt(365) if btc_downside_std > 0 else 0
        
        comparison = [
            RiskAdjustedComparison(
                metric_name="Sharpe Ratio",
                portfolio_value=round(float(metrics.sharpe_ratio or 0), 2),
                benchmark_value=round(float(btc_sharpe), 2)
            ),
            RiskAdjustedComparison(
                metric_name="Sortino Ratio",
                portfolio_value=round(float(metrics.sortino_ratio or 0), 2),
                benchmark_value=round(float(btc_sortino), 2)
            )
        ]
        
        return comparison

    def get_nav_history(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Генерує історію NAV (Net Asset Value) за часом.
        
        Args:
            trades: Список угод
            
        Returns:
            Список NAVHistoryPoint
        """
        from .models import NAVHistoryPoint
        
        closed_trades = [t for t in trades if t.status != TradeStatus.ACTIVE]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = pd.to_datetime(trades_df['date']).dt.tz_localize(KYIV_TZ)
        trades_df = trades_df.sort_values('date')
        
        # Розраховуємо NAV (початковий баланс + накопичений PnL)
        trades_df['cumulative_pnl'] = trades_df['profit_amount'].cumsum()
        trades_df['nav'] = self.initial_balance + trades_df['cumulative_pnl']
        
        # Підготовка для JSON серіалізації
        trades_df = prepare_dataframe_for_json(trades_df)
        
        return [
            NAVHistoryPoint(
                trade_date=row['date'].date(),
                nav=round(float(row['nav']), 2)
            )
            for _, row in trades_df.iterrows()
        ]

    def get_rolling_information_ratio(
        self,
        trades: List[Trade],
        window: int = 20
    ) -> List:
        """
        Генерує Rolling Information Ratio за часом.
        
        Args:
            trades: Список угод
            window: Розмір вікна для rolling розрахунку
            
        Returns:
            Список RollingInformationRatioPoint
        """
        from .models import RollingInformationRatioPoint
        
        closed_trades = [t for t in trades if t.status != TradeStatus.ACTIVE]
        
        if len(closed_trades) < 2:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = pd.to_datetime(trades_df['date']).dt.tz_localize(KYIV_TZ)
        trades_df = trades_df.sort_values('date')
        
        start_date = trades_df['date'].min().date()
        end_date = trades_df['date'].max().date()
        
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty or len(benchmark_df) < 2:
            return []
        
        # Створюємо daily equity curve
        date_range = pd.date_range(start=start_date, end=end_date, freq='D')
        equity_df = pd.DataFrame({'date': date_range})
        equity_df['date'] = pd.to_datetime(equity_df['date']).dt.tz_localize(KYIV_TZ)
        
        trades_df['cumulative_pnl'] = trades_df['profit_amount'].cumsum()
        trades_df['nav'] = self.initial_balance + trades_df['cumulative_pnl']
        
        equity_df = equity_df.merge(
            trades_df[['date', 'nav']], 
            on='date', 
            how='left'
        )
        equity_df['nav'] = equity_df['nav'].ffill().fillna(self.initial_balance)
        equity_df['portfolio_return'] = equity_df['nav'].pct_change()
        
        # Merge з BTC - нормалізуємо дати
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'], KYIV_TZ)
        equity_df['date_only'] = equity_df['date'].dt.normalize()
        benchmark_df['date_only'] = benchmark_df['date'].dt.normalize()
        merged = equity_df[['date_only', 'nav', 'portfolio_return']].merge(
            benchmark_df[['date_only', 'price']], 
            on='date_only', 
            how='inner'
        )
        merged.rename(columns={'date_only': 'date'}, inplace=True)
        
        if len(merged) < window:
            return []
        
        merged['btc_return'] = merged['price'].pct_change()
        merged['excess_return'] = merged['portfolio_return'] - merged['btc_return']
        
        # Rolling Tracking Error та Information Ratio
        merged['rolling_te'] = merged['excess_return'].rolling(window=window).std() * np.sqrt(252)
        merged['rolling_excess_mean'] = merged['excess_return'].rolling(window=window).mean() * 252
        merged['rolling_ir'] = merged['rolling_excess_mean'] / merged['rolling_te']
        
        result_df = merged.dropna(subset=['rolling_ir'])
        
        # Підготовка для JSON серіалізації
        result_df = prepare_dataframe_for_json(result_df)
        
        return [
            RollingInformationRatioPoint(
                trade_date=row['date'].date(),
                information_ratio=round(float(row['rolling_ir']), 2)
            )
            for _, row in result_df.iterrows()
        ]

    def get_expected_vs_actual_return(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Порівняння Expected Return (CAPM) vs Actual Return.
        
        Args:
            trades: Список угод
            
        Returns:
            Список ExpectedVsActualReturn
        """
        from .models import ExpectedVsActualReturn
        
        metrics = self.calculate_metrics(trades)
        
        if metrics.expected_return is None:
            return []
        
        return [
            ExpectedVsActualReturn(
                metric_name="Expected Return",
                return_value=round(float(metrics.expected_return), 2)
            ),
            ExpectedVsActualReturn(
                metric_name="Actual Return",
                return_value=round(float(metrics.portfolio_return or 0), 2)
            )
        ]

    def get_comparative_drawdown(
        self,
        trades: List[Trade]
    ) -> List:
        """
        Порівняльні просадки: Portfolio vs BTC.
        
        Args:
            trades: Список угод
            
        Returns:
            Список ComparativeDrawdownPoint
        """
        from .models import ComparativeDrawdownPoint
        
        closed_trades = [t for t in trades if t.status != TradeStatus.ACTIVE]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = pd.to_datetime(trades_df['date']).dt.tz_localize(KYIV_TZ)
        trades_df = trades_df.sort_values('date')
        
        start_date = trades_df['date'].min().date()
        end_date = trades_df['date'].max().date()
        
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty:
            return []
        
        # Portfolio drawdown
        trades_df['cumulative_pnl'] = trades_df['profit_amount'].cumsum()
        trades_df['nav'] = self.initial_balance + trades_df['cumulative_pnl']
        trades_df['hwm'] = trades_df['nav'].expanding().max()
        trades_df['drawdown'] = ((trades_df['nav'] - trades_df['hwm']) / trades_df['hwm'] * 100)
        
        # BTC drawdown
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'], KYIV_TZ)
        benchmark_df = benchmark_df.sort_values('date')
        benchmark_df['hwm_btc'] = benchmark_df['price'].expanding().max()
        benchmark_df['btc_drawdown'] = ((benchmark_df['price'] - benchmark_df['hwm_btc']) / benchmark_df['hwm_btc'] * 100)
        
        # Merge - нормалізуємо дати
        trades_df['date_only'] = trades_df['date'].dt.normalize()
        benchmark_df['date_only'] = benchmark_df['date'].dt.normalize()
        merged = trades_df[['date_only', 'drawdown']].merge(
            benchmark_df[['date_only', 'btc_drawdown']], 
            on='date_only', 
            how='inner'
        )
        merged.rename(columns={'date_only': 'date'}, inplace=True)
        
        # Підготовка для JSON серіалізації
        merged = prepare_dataframe_for_json(merged)
        
        return [
            ComparativeDrawdownPoint(
                trade_date=row['date'].date(),
                portfolio_drawdown=round(float(row['drawdown']), 2),
                btc_drawdown=round(float(row['btc_drawdown']), 2)
            )
            for _, row in merged.iterrows()
        ]

    def get_nav_vs_high_watermark(
        self,
        trades: List[Trade]
    ) -> List:
        """
        NAV vs High Watermark для візуалізації просадок.
        
        Args:
            trades: Список угод
            
        Returns:
            Список NAVvsHighWatermarkPoint
        """
        from .models import NAVvsHighWatermarkPoint
        
        closed_trades = [t for t in trades if t.status != TradeStatus.ACTIVE]
        
        if not closed_trades:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = pd.to_datetime(trades_df['date']).dt.tz_localize(KYIV_TZ)
        trades_df = trades_df.sort_values('date')
        
        trades_df['cumulative_pnl'] = trades_df['profit_amount'].cumsum()
        trades_df['nav'] = self.initial_balance + trades_df['cumulative_pnl']
        trades_df['hwm'] = trades_df['nav'].expanding().max()
        
        # Підготовка для JSON серіалізації
        trades_df = prepare_dataframe_for_json(trades_df)
        
        return [
            NAVvsHighWatermarkPoint(
                trade_date=row['date'].date(),
                nav=round(float(row['nav']), 2),
                high_watermark=round(float(row['hwm']), 2)
            )
            for _, row in trades_df.iterrows()
        ]

    def get_rolling_tracking_error(
        self,
        trades: List[Trade],
        window: int = 20
    ) -> List:
        """
        Rolling Tracking Error за часом.
        
        Args:
            trades: Список угод
            window: Розмір вікна для rolling розрахунку
            
        Returns:
            Список RollingTrackingErrorPoint
        """
        from .models import RollingTrackingErrorPoint
        
        closed_trades = [t for t in trades if t.status != TradeStatus.ACTIVE]
        
        if len(closed_trades) < 2:
            return []
        
        trades_df = pd.DataFrame([t.model_dump(by_alias=True) for t in closed_trades])
        trades_df['date'] = pd.to_datetime(trades_df['date']).dt.tz_localize(KYIV_TZ)
        trades_df = trades_df.sort_values('date')
        
        start_date = trades_df['date'].min().date()
        end_date = trades_df['date'].max().date()
        
        benchmark_df = self.fetch_benchmark_data(start_date, end_date)
        
        if benchmark_df.empty or len(benchmark_df) < 2:
            return []
        
        # Створюємо daily equity curve
        date_range = pd.date_range(start=start_date, end=end_date, freq='D')
        equity_df = pd.DataFrame({'date': date_range})
        equity_df['date'] = pd.to_datetime(equity_df['date']).dt.tz_localize(KYIV_TZ)
        
        trades_df['cumulative_pnl'] = trades_df['profit_amount'].cumsum()
        trades_df['nav'] = self.initial_balance + trades_df['cumulative_pnl']
        
        equity_df = equity_df.merge(
            trades_df[['date', 'nav']], 
            on='date', 
            how='left'
        )
        equity_df['nav'] = equity_df['nav'].ffill().fillna(self.initial_balance)
        equity_df['portfolio_return'] = equity_df['nav'].pct_change()
        
        # Merge з BTC - нормалізуємо дати
        benchmark_df['date'] = ensure_timezone_aware(benchmark_df['date'], KYIV_TZ)
        equity_df['date_only'] = equity_df['date'].dt.normalize()
        benchmark_df['date_only'] = benchmark_df['date'].dt.normalize()
        merged = equity_df[['date_only', 'nav', 'portfolio_return']].merge(
            benchmark_df[['date_only', 'price']], 
            on='date_only', 
            how='inner'
        )
        merged.rename(columns={'date_only': 'date'}, inplace=True)
        
        if len(merged) < window:
            return []
        
        merged['btc_return'] = merged['price'].pct_change()
        merged['excess_return'] = merged['portfolio_return'] - merged['btc_return']
        
        # Rolling Tracking Error
        merged['rolling_te'] = merged['excess_return'].rolling(window=window).std() * np.sqrt(252) * 100
        
        result_df = merged.dropna(subset=['rolling_te'])
        
        # Підготовка для JSON серіалізації
        result_df = prepare_dataframe_for_json(result_df)
        
        return [
            RollingTrackingErrorPoint(
                trade_date=row['date'].date(),
                tracking_error=round(float(row['rolling_te']), 2)
            )
            for _, row in result_df.iterrows()
        ]
