"""
Pydantic моделі для Trading Journal
"""
from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field
from datetime import date


class TradeType(str, Enum):
    """Тип торгівлі"""
    OPTION = "Option"
    FUTURES = "Futures"
    CRYPTO = "Crypto"


class TradeStyle(str, Enum):
    """Стиль торгівлі"""
    SWING = "Swing"
    INTRADAY = "Intraday"
    SMART_IDEA = "Smart Idea"


class TradeDirection(str, Enum):
    """Напрямок угоди"""
    LONG = "Long"
    SHORT = "Short"


class TradeStatus(str, Enum):
    """Статус угоди"""
    TP = "TP"      # Take Profit
    SL = "SL"      # Stop Loss
    BE = "BE"      # Break Even
    ACTIVE = "Active"


class TradeBase(BaseModel):
    """Базова модель для угоди"""
    trade_date: date = Field(..., alias="date", description="Дата входу (YYYY-MM-DD)")
    pair: str = Field(..., min_length=1, max_length=20, description="Тікер (напр. BTCUSDT, SOL)")
    trade_type: TradeType = Field(..., alias="type", description="Тип торгівлі")
    style: TradeStyle = Field(..., description="Стиль торгівлі")
    direction: TradeDirection = Field(..., description="Напрямок угоди")
    risk_amount: float = Field(..., ge=0, description="Сума ризику в доларах (R)")
    profit_amount: float = Field(..., description="Реалізований PnL в доларах")
    rr_ratio: float = Field(..., ge=0, description="Цільове співвідношення Risk/Reward")
    status: TradeStatus = Field(..., description="Статус угоди")
    notes: Optional[str] = Field(None, description="Нотатки про угоду")
    image_path: Optional[str] = Field(None, alias="image_filename", description="Шлях до зображення")
    portfolio_id: int = Field(..., description="ID портфеля (обов'язково)")
    entry_price: Optional[float] = Field(None, description="Ціна входу")
    exit_price: Optional[float] = Field(None, description="Ціна виходу")
    
    model_config = {"populate_by_name": True}


class TradeCreate(TradeBase):
    """Модель для створення нової угоди"""
    pass


class TradeUpdate(BaseModel):
    """Модель для оновлення угоди (всі поля опціональні)"""
    trade_date: Optional[date] = Field(None, alias="date")
    pair: Optional[str] = Field(None, min_length=1, max_length=20)
    trade_type: Optional[TradeType] = Field(None, alias="type")
    style: Optional[TradeStyle] = None
    direction: Optional[TradeDirection] = None
    risk_amount: Optional[float] = Field(None, ge=0)
    profit_amount: Optional[float] = None
    rr_ratio: Optional[float] = Field(None, ge=0)
    status: Optional[TradeStatus] = None
    notes: Optional[str] = None
    image_path: Optional[str] = Field(None, alias="image_filename")
    portfolio_id: Optional[int] = Field(None, description="ID портфеля (опціонально для оновлення)")
    entry_price: Optional[float] = None
    exit_price: Optional[float] = None
    
    model_config = {"populate_by_name": True}


class Trade(TradeBase):
    """Повна модель угоди з ID"""
    id: int = Field(..., description="Унікальний ідентифікатор")
    portfolio_name: Optional[str] = Field(None, description="Назва портфелю")
    portfolio_initial_capital: Optional[float] = Field(None, description="Початковий капітал портфелю")

    model_config = {"populate_by_name": True, "from_attributes": True}


class TradeFilters(BaseModel):
    """Фільтри для угод"""
    trade_type: Optional[List[TradeType]] = Field(None, alias="type")
    style: Optional[List[TradeStyle]] = None
    direction: Optional[TradeDirection] = None
    status: Optional[List[TradeStatus]] = None
    date_from: Optional[date] = None
    date_to: Optional[date] = None
    pair: Optional[str] = None
    portfolio_id: Optional[int] = None
    
    model_config = {"populate_by_name": True}


class PortfolioMetrics(BaseModel):
    """Модель для метрик портфеля"""
    # Базові метрики
    total_trades: int = Field(..., description="Загальна кількість угод")
    winning_trades: int = Field(..., description="Кількість прибуткових угод")
    losing_trades: int = Field(..., description="Кількість збиткових угод")
    win_rate: float = Field(..., description="Відсоток виграшних угод")
    
    # NAV та доходність
    initial_balance: float = Field(..., description="Початковий баланс")
    current_nav: float = Field(..., description="Поточна NAV портфеля")
    total_profit: float = Field(..., description="Загальний прибуток/збиток")
    portfolio_return: float = Field(..., description="Доходність портфеля (%)")
    high_watermark: float = Field(..., description="Історичний максимум NAV")
    
    # Бенчмарк метрики
    benchmark_return: float = Field(..., description="Доходність BTC бенчмарку (%)")
    excess_return: float = Field(..., description="Надлишкова доходність над бенчмарком")
    
    # Просадки
    max_drawdown_portfolio: float = Field(..., description="Максимальна просадка портфеля (%)")
    max_drawdown_benchmark: float = Field(..., description="Максимальна просадка бенчмарку (%)")
    drawdown_outperformance: float = Field(..., description="Перевага по просадці")
    
    # Ризик-метрики
    beta: float = Field(..., description="Бета відносно BTC")
    expected_return: float = Field(..., description="Очікувана доходність (CAPM)")
    information_ratio: float = Field(..., description="Information Ratio")
    tracking_error: float = Field(..., description="Tracking Error (%)")
    sharpe_ratio: float = Field(..., description="Sharpe Ratio")
    sortino_ratio: Optional[float] = Field(None, description="Sortino Ratio")
    
    # 30D Rolling метрики
    correlation_30d: float = Field(..., description="30-денна кореляція з BTC")
    excess_return_30d_annualized: float = Field(..., description="30D Excess Return (annualized)")
    sharpe_30d: float = Field(..., description="30-денний Sharpe Ratio")
    sortino_30d: Optional[float] = Field(None, description="30-денний Sortino Ratio")
    
    # R-метрики
    total_r: float = Field(..., description="Загальний R (profit/risk)")
    average_r: float = Field(..., description="Середній R на угоду")
    
    # Інтерпретації
    ir_interpretation: str = Field(..., description="Інтерпретація IR")
    risk_level: str = Field(..., description="Рівень ризику")


class EquityCurvePoint(BaseModel):
    """Точка на кривій капіталу"""
    curve_date: date = Field(..., alias="date")
    portfolio_nav: float
    benchmark_nav: float
    portfolio_drawdown: float
    benchmark_drawdown: float
    
    model_config = {"populate_by_name": True}


class AssetsExposure(BaseModel):
    """Статистика експозиції по активах"""
    pair: str = Field(..., description="Торгова пара")
    long_count: int = Field(..., description="Кількість Long позицій")
    short_count: int = Field(..., description="Кількість Short позицій")
    long_profit: float = Field(..., description="Прибуток з Long позицій")
    short_profit: float = Field(..., description="Прибуток з Short позицій")
    total_profit: float = Field(..., description="Загальний прибуток по парі")
    win_rate: float = Field(..., description="Win Rate по парі")
    total_trades: int = Field(..., description="Всього угод")


class AlphaCurvePoint(BaseModel):
    """Точка на кривій Alpha (Excess Return)"""
    curve_date: date = Field(..., alias="date")
    cumulative_alpha: float = Field(..., description="Накопичена альфа (%)")
    
    model_config = {"populate_by_name": True}


class DrawdownPoint(BaseModel):
    """Точка просадки (Underwater Chart)"""
    curve_date: date = Field(..., alias="date")
    portfolio_drawdown: float = Field(..., description="Просадка портфеля (%)")
    benchmark_drawdown: float = Field(..., description="Просадка бенчмарку (%)")
    
    model_config = {"populate_by_name": True}


class RollingMetricsPoint(BaseModel):
    """Точка ковзних метрик (30D)"""
    curve_date: date = Field(..., alias="date")
    rolling_beta: Optional[float] = Field(None, description="30D Rolling Beta")
    rolling_correlation: Optional[float] = Field(None, description="30D Rolling Correlation")
    rolling_sharpe: Optional[float] = Field(None, description="30D Rolling Sharpe")
    
    model_config = {"populate_by_name": True}


class DailyReturnPoint(BaseModel):
    """Точка денних returns (Volatility Chart)"""
    curve_date: date = Field(..., alias="date")
    portfolio_return: float = Field(..., description="Денний return портфеля (%)")
    benchmark_return: float = Field(..., description="Денний return бенчмарку (%)")
    
    model_config = {"populate_by_name": True}


class RollingWinRatePoint(BaseModel):
    """Точка ковзного Win Rate"""
    curve_date: date = Field(..., alias="date")
    win_rate: float = Field(..., description="Win rate (%)")
    winning_trades: int = Field(..., description="Кількість виграшних трейдів")
    total_trades: int = Field(..., description="Загальна кількість трейдів")
    
    model_config = {"populate_by_name": True}


class RMultipleDistribution(BaseModel):
    """Розподіл R-Multiple"""
    r_bucket: str = Field(..., description="R діапазон (напр. '-2R to -1R')")
    count: int = Field(..., description="Кількість трейдів")
    percentage: float = Field(..., description="Відсоток від загальної кількості")
    
    model_config = {"populate_by_name": True}


class RiskAdjustedComparison(BaseModel):
    """Порівняння risk-adjusted метрик"""
    metric_name: str = Field(..., description="Назва метрики (Sharpe/Sortino)")
    portfolio_value: float = Field(..., description="Значення для портфеля")
    benchmark_value: float = Field(..., description="Значення для бенчмарку")
    
    model_config = {"populate_by_name": True}


class NAVHistoryPoint(BaseModel):
    """Точка історії NAV"""
    trade_date: date = Field(..., alias="date", description="Дата")
    nav: float = Field(..., description="Net Asset Value")
    
    model_config = {"populate_by_name": True}


class RollingInformationRatioPoint(BaseModel):
    """Точка Rolling Information Ratio"""
    trade_date: date = Field(..., alias="date", description="Дата")
    information_ratio: float = Field(..., description="Information Ratio")
    
    model_config = {"populate_by_name": True}


class ExpectedVsActualReturn(BaseModel):
    """Expected vs Actual Return порівняння"""
    metric_name: str = Field(..., description="Назва (Expected/Actual)")
    return_value: float = Field(..., description="Значення дохідності (%)")
    
    model_config = {"populate_by_name": True}


class ComparativeDrawdownPoint(BaseModel):
    """Точка порівняльних просадок"""
    trade_date: date = Field(..., alias="date", description="Дата")
    portfolio_drawdown: float = Field(..., description="Просадка портфеля (%)")
    btc_drawdown: float = Field(..., description="Просадка BTC (%)")
    
    model_config = {"populate_by_name": True}


class NAVvsHighWatermarkPoint(BaseModel):
    """Точка NAV vs High Watermark"""
    trade_date: date = Field(..., alias="date", description="Дата")
    nav: float = Field(..., description="Net Asset Value")
    high_watermark: float = Field(..., description="High Watermark")
    
    model_config = {"populate_by_name": True}


class RollingTrackingErrorPoint(BaseModel):
    """Точка Rolling Tracking Error"""
    trade_date: date = Field(..., alias="date", description="Дата")
    tracking_error: float = Field(..., description="Tracking Error (%)")
    
    model_config = {"populate_by_name": True}


class SettingsModel(BaseModel):
    """Налаштування портфеля"""
    initial_balance: float = Field(default=100000.0, ge=0, description="Початковий баланс")
    risk_free_rate: float = Field(default=0.04, ge=0, le=1, description="Безризикова ставка (річна)")


# ==================== ПОРТФЕЛІ ====================

class PortfolioBase(BaseModel):
    """Базова модель для портфеля"""
    name: str = Field(..., min_length=1, max_length=100, description="Назва портфеля")
    initial_capital: float = Field(..., ge=0, description="Початковий капітал")
    description: Optional[str] = Field(None, description="Опис портфеля")
    is_active: bool = Field(default=True, description="Чи активний портфель")


class PortfolioCreate(PortfolioBase):
    """Модель для створення нового портфеля"""
    pass


class PortfolioUpdate(BaseModel):
    """Модель для оновлення портфеля (всі поля опціональні)"""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    initial_capital: Optional[float] = Field(None, ge=0)
    description: Optional[str] = None
    is_active: Optional[bool] = None


class Portfolio(PortfolioBase):
    """Повна модель портфеля з ID та обчислюваними полями"""
    id: int = Field(..., description="Унікальний ідентифікатор")
    current_capital: float = Field(default=0, description="Поточний капітал")
    total_profit: float = Field(default=0, description="Загальний прибуток")
    total_trades: int = Field(default=0, description="Кількість трейдів")
    created_at: Optional[str] = Field(None, description="Дата створення")
    
    model_config = {"from_attributes": True}
