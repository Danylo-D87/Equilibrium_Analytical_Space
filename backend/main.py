"""
FastAPI Main Application - Trading Journal API
"""
import os
import uuid
import aiofiles
import pandas as pd
from pathlib import Path
from typing import List, Optional
from datetime import date, datetime

from fastapi import FastAPI, HTTPException, UploadFile, File, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from .models import (
    Trade, TradeCreate, TradeUpdate, TradeFilters,
    TradeType, TradeStyle, TradeDirection, TradeStatus,
    PortfolioMetrics, EquityCurvePoint, SettingsModel, AssetsExposure,
    Portfolio, PortfolioCreate, PortfolioUpdate
)
from . import database
from .portfolio_analyzer import PortfolioAnalyzer
from .timezone_utils import get_current_date_kyiv, get_today_kyiv_str
from .export_import_service import ExportImportService


# Ініціалізація додатку
app = FastAPI(
    title="Trading Journal API",
    description="API для управління торговим журналом з розрахунком професійних метрик",
    version="1.0.0"
)

# Налаштовуємо FastAPI для використання alias в response
from fastapi.responses import JSONResponse
from fastapi.encoders import jsonable_encoder

# CORS для React фронтенду
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Шляхи до файлів
BASE_DIR = Path(__file__).resolve().parent.parent
IMAGES_DIR = BASE_DIR / "images"
TEMP_DIR = BASE_DIR / "temp"

# Створюємо папку для зображень
IMAGES_DIR.mkdir(exist_ok=True)
TEMP_DIR.mkdir(exist_ok=True)

# Ініціалізація бази даних
database.init_database()

# Налаштування за замовчуванням
settings = SettingsModel()

# Ініціалізація сервісу експорту/імпорту
export_import_service = ExportImportService(
    images_dir=IMAGES_DIR,
    temp_dir=TEMP_DIR
)


def get_analyzer() -> PortfolioAnalyzer:
    """Дефолтний аналізатор з налаштуваннями (використовується для backward compatibility)."""
    return PortfolioAnalyzer(
        initial_balance=settings.initial_balance,
        risk_free_rate=settings.risk_free_rate
    )


def get_analyzer_for_portfolios(portfolio_ids: Optional[List[int]] = None) -> PortfolioAnalyzer:
    """
    Створює аналізатор з initial_balance на основі обраних портфелів.
    
    Args:
        portfolio_ids: Список ID портфелів. Якщо None або порожній - всі портфелі.
    
    Returns:
        PortfolioAnalyzer з правильним initial_balance
    """
    initial_balance = get_initial_balance_for_portfolios(portfolio_ids)
    return PortfolioAnalyzer(
        initial_balance=initial_balance,
        risk_free_rate=settings.risk_free_rate
    )


def get_initial_balance_for_portfolios(portfolio_ids: Optional[List[int]] = None) -> float:
    """
    Розраховує initial_balance на основі обраних портфелів.
    
    Args:
        portfolio_ids: Список ID портфелів. Якщо None або порожній - всі портфелі.
    
    Returns:
        Сума initial_capital обраних портфелів
    """
    portfolios = database.get_all_portfolios()
    
    if not portfolios:
        # Якщо немає портфелів, використовуємо дефолтні налаштування
        return settings.initial_balance
    
    # Якщо portfolio_ids не вказані або порожні - сумуємо всі портфелі
    if not portfolio_ids or len(portfolio_ids) == 0:
        return sum(p['initial_capital'] for p in portfolios)
    
    # Сумуємо тільки обрані портфелі
    return sum(p['initial_capital'] for p in portfolios if p['id'] in portfolio_ids)


def df_row_to_trade(row) -> dict:
    """Конвертує рядок DataFrame в dict для Trade модель"""
    import math
    # Конвертуємо row в dict
    if isinstance(row, pd.Series):
        data = row.to_dict()
    else:
        data = dict(row)
    
    # Замінюємо NaN на None (pandas повертає NaN для NULL полів)
    for key, value in data.items():
        if isinstance(value, float) and math.isnan(value):
            data[key] = None
    
    # Перейменовуємо image_path на image_filename
    if 'image_path' in data:
        data['image_filename'] = data.get('image_path')
        # Не видаляємо image_path, щоб уникнути помилок
    
    return data


def apply_trade_filters(
    df: pd.DataFrame,
    type: Optional[List[TradeType]] = None,
    style: Optional[List[TradeStyle]] = None,
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = None,
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = None,
    only_active_portfolios: bool = True
) -> pd.DataFrame:
    """Застосовує фільтри до DataFrame з трейдами.
    
    Args:
        only_active_portfolios: Якщо True, фільтрує тільки трейди з активних портфелів
    """
    if df.empty:
        return df
    
    # Фільтруємо тільки трейди з активних портфелів
    if only_active_portfolios:
        active_portfolios = database.get_all_portfolios()
        active_portfolio_ids = [p['id'] for p in active_portfolios if p.get('is_active', True)]
        if active_portfolio_ids:
            df = df[df['portfolio_id'].isin(active_portfolio_ids)]
        else:
            # Якщо немає активних портфелів, повертаємо порожній DataFrame
            return df.iloc[0:0]
    
    if type is not None and isinstance(type, list) and len(type) > 0:
        df = df[df['type'].isin([t.value for t in type])]
    if style is not None and isinstance(style, list) and len(style) > 0:
        df = df[df['style'].isin([s.value for s in style])]
    if direction is not None:
        df = df[df['direction'] == direction.value]
    if status is not None and isinstance(status, list) and len(status) > 0:
        df = df[df['status'].isin([s.value for s in status])]
    if pair is not None:
        df = df[df['pair'] == pair]
    if date_from is not None:
        df = df[df['date'] >= str(date_from)]
    if date_to is not None:
        df = df[df['date'] <= str(date_to)]
    if portfolio_id is not None and isinstance(portfolio_id, list) and len(portfolio_id) > 0:
        df = df[df['portfolio_id'].isin(portfolio_id)]
    
    return df


def get_orphan_trades() -> pd.DataFrame:
    """Отримати трейди без актуального портфеля (сироти)."""
    df = database.get_all_trades()
    if df.empty:
        return df
    
    active_portfolios = database.get_all_portfolios()
    active_portfolio_ids = [p['id'] for p in active_portfolios]
    
    # Фільтруємо трейди, portfolio_id яких не в списку активних портфелів
    orphan_df = df[~df['portfolio_id'].isin(active_portfolio_ids)]
    return orphan_df


# ==================== НАЛАШТУВАННЯ ====================

@app.get("/api/settings", response_model=SettingsModel, tags=["Settings"])
async def get_settings():
    """Отримати поточні налаштування."""
    return settings


@app.put("/api/settings", response_model=SettingsModel, tags=["Settings"])
async def update_settings(new_settings: SettingsModel):
    """Оновити налаштування."""
    global settings
    settings = new_settings
    return settings


# ==================== ПОРТФЕЛІ ====================

@app.get("/api/portfolios", response_model=List[Portfolio], tags=["Portfolios"])
async def get_portfolios():
    """Отримати список всіх портфелів з метриками."""
    portfolios = database.get_all_portfolios()
    return portfolios


@app.get("/api/portfolios/{portfolio_id}", response_model=Portfolio, tags=["Portfolios"])
async def get_portfolio(portfolio_id: int):
    """Отримати портфель за ID."""
    portfolio = database.get_portfolio_by_id(portfolio_id)
    if not portfolio:
        raise HTTPException(status_code=404, detail=f"Портфель з ID {portfolio_id} не знайдено")
    return portfolio


@app.post("/api/portfolios", response_model=Portfolio, status_code=201, tags=["Portfolios"])
async def create_portfolio(portfolio_data: PortfolioCreate):
    """Створити новий портфель."""
    try:
        portfolio_id = database.create_portfolio(portfolio_data.model_dump())
        portfolio = database.get_portfolio_by_id(portfolio_id)
        return portfolio
    except Exception as e:
        if "UNIQUE constraint failed" in str(e):
            raise HTTPException(status_code=400, detail="Портфель з такою назвою вже існує")
        raise HTTPException(status_code=500, detail=str(e))


@app.put("/api/portfolios/{portfolio_id}", response_model=Portfolio, tags=["Portfolios"])
async def update_portfolio(portfolio_id: int, portfolio_data: PortfolioUpdate):
    """Оновити портфель."""
    update_dict = portfolio_data.model_dump(exclude_unset=True)
    
    if not database.update_portfolio(portfolio_id, update_dict):
        raise HTTPException(status_code=404, detail=f"Портфель з ID {portfolio_id} не знайдено")
    
    portfolio = database.get_portfolio_by_id(portfolio_id)
    return portfolio


@app.delete("/api/portfolios/{portfolio_id}", tags=["Portfolios"])
async def delete_portfolio(portfolio_id: int):
    """Видалити портфель. Трейди залишаться без прив'язки."""
    if not database.delete_portfolio(portfolio_id):
        raise HTTPException(status_code=404, detail=f"Портфель з ID {portfolio_id} не знайдено")
    return {"message": f"Портфель {portfolio_id} успішно видалено"}


# ==================== УГОДИ CRUD ====================

@app.get("/api/trades", response_model=List[Trade], response_model_by_alias=True, tags=["Trades"])
async def get_trades(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None),
    include_inactive: bool = Query(False, description="Включити трейди з неактивних портфелів")
):
    """
    Отримати список угод з опціональними фільтрами.
    За замовчуванням повертає тільки трейди з активних портфелів.
    """
    df = database.get_all_trades()
    
    if df.empty:
        return []
    
    # Застосовуємо фільтри
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id, only_active_portfolios=not include_inactive)
    
    # Конвертуємо в Trade моделі
    return [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()]


@app.get("/api/trades/orphan", response_model=List[Trade], response_model_by_alias=True, tags=["Trades"])
async def get_orphan_trades_endpoint():
    """
    Отримати список угод без актуального портфеля (сироти).
    Це трейди, portfolio_id яких не відповідає жодному існуючому портфелю.
    """
    df = get_orphan_trades()
    
    if df.empty:
        return []
    
    return [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()]


@app.get("/api/trades/orphan/summary", tags=["Trades"])
async def get_orphan_trades_summary():
    """
    Отримати статистику по трейдах без актуального портфеля.
    """
    df = get_orphan_trades()
    
    if df.empty:
        return {
            "count": 0,
            "total_profit": 0,
            "unique_portfolio_ids": []
        }
    
    return {
        "count": len(df),
        "total_profit": float(df['profit_amount'].sum()),
        "unique_portfolio_ids": df['portfolio_id'].unique().tolist()
    }


@app.get("/api/trades/{trade_id}", response_model=Trade, response_model_by_alias=True, tags=["Trades"])
async def get_trade(trade_id: int):
    """Отримати угоду за ID."""
    df = database.get_all_trades()
    trade_row = df[df['id'] == trade_id]
    
    if trade_row.empty:
        raise HTTPException(status_code=404, detail=f"Угоду з ID {trade_id} не знайдено")
    
    return Trade(**df_row_to_trade(trade_row.iloc[0]))


@app.post("/api/trades", response_model=Trade, response_model_by_alias=True, status_code=201, tags=["Trades"])
async def create_trade(trade_data: TradeCreate, analyzer: PortfolioAnalyzer = Depends(get_analyzer)):
    """Створити нову угоду."""
    # Використовуємо by_alias=True для отримання правильних назв полів
    trade_dict = trade_data.model_dump(by_alias=True)
    
    # Перейменовуємо поля відповідно до БД
    db_dict = {
        'date': trade_dict.get('date'),
        'pair': trade_dict.get('pair'),
        'type': trade_dict.get('type'),
        'style': trade_dict.get('style'),
        'direction': trade_dict.get('direction'),
        'status': trade_dict.get('status'),
        'risk_amount': trade_dict.get('risk_amount'),
        'profit_amount': trade_dict.get('profit_amount'),
        'rr_ratio': trade_dict.get('rr_ratio'),
        'notes': trade_dict.get('notes'),
        'image_path': trade_dict.get('image_filename'),
        'portfolio_id': trade_dict.get('portfolio_id'),
        'entry_price': trade_dict.get('entry_price'),
        'exit_price': trade_dict.get('exit_price')
    }
    
    trade_id = database.add_trade(db_dict)
    
    # Оновлюємо дані BTC після додавання трейда
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    # Повертаємо створену угоду
    df = database.get_all_trades()
    new_trade = df[df['id'] == trade_id].iloc[0]
    return Trade(**df_row_to_trade(new_trade))


@app.put("/api/trades/{trade_id}", response_model=Trade, response_model_by_alias=True, tags=["Trades"])
async def update_trade(trade_id: int, trade_data: TradeUpdate):
    """Оновити угоду."""
    # Використовуємо by_alias=True для отримання правильних назв полів
    trade_dict = trade_data.model_dump(exclude_unset=True, by_alias=True)
    
    # Перейменовуємо поля відповідно до БД
    db_dict = {}
    if 'date' in trade_dict:
        db_dict['date'] = trade_dict['date']
    if 'pair' in trade_dict:
        db_dict['pair'] = trade_dict['pair']
    if 'type' in trade_dict:
        db_dict['type'] = trade_dict['type']
    if 'style' in trade_dict:
        db_dict['style'] = trade_dict['style']
    if 'direction' in trade_dict:
        db_dict['direction'] = trade_dict['direction']
    if 'status' in trade_dict:
        db_dict['status'] = trade_dict['status']
    if 'risk_amount' in trade_dict:
        db_dict['risk_amount'] = trade_dict['risk_amount']
    if 'profit_amount' in trade_dict:
        db_dict['profit_amount'] = trade_dict['profit_amount']
    if 'rr_ratio' in trade_dict:
        db_dict['rr_ratio'] = trade_dict['rr_ratio']
    if 'notes' in trade_dict:
        db_dict['notes'] = trade_dict['notes']
    if 'image_filename' in trade_dict:
        db_dict['image_path'] = trade_dict['image_filename']
    if 'portfolio_id' in trade_dict:
        db_dict['portfolio_id'] = trade_dict['portfolio_id']
    if 'entry_price' in trade_dict:
        db_dict['entry_price'] = trade_dict['entry_price']
    if 'exit_price' in trade_dict:
        db_dict['exit_price'] = trade_dict['exit_price']
    
    success = database.update_trade(trade_id, db_dict)
    
    if not success:
        raise HTTPException(status_code=404, detail=f"Угоду з ID {trade_id} не знайдено")
    
    # Оновлюємо дані BTC після оновлення трейда (може змінитись дата)
    if 'date' in db_dict:
        try:
            analyzer = PortfolioAnalyzer()
            analyzer.refresh_benchmark_data()
        except Exception as e:
            print(f"Warning: Failed to refresh BTC data: {e}")
    
    # Повертаємо оновлену угоду
    df = database.get_all_trades()
    updated_trade = df[df['id'] == trade_id].iloc[0]
    return Trade(**df_row_to_trade(updated_trade))


@app.delete("/api/trades/{trade_id}", tags=["Trades"])
async def delete_trade(trade_id: int):
    """Видалити угоду."""
    # Отримуємо угоду для видалення зображення
    df = database.get_all_trades()
    trade_row = df[df['id'] == trade_id]
    
    if trade_row.empty:
        raise HTTPException(status_code=404, detail=f"Угоду з ID {trade_id} не знайдено")
    
    trade_data = df_row_to_trade(trade_row.iloc[0])
    
    # Видаляємо з БД
    if not database.delete_trade(trade_id):
        raise HTTPException(status_code=404, detail=f"Угоду з ID {trade_id} не знайдено")
    
    # Видаляємо зображення, якщо є
    image_filename = trade_data.get('image_path') or trade_data.get('image_filename')
    if image_filename:
        image_path = IMAGES_DIR / image_filename
        if image_path.exists():
            os.remove(image_path)
    
    return {"message": f"Угоду {trade_id} успішно видалено"}


# ==================== ЗОБРАЖЕННЯ ====================

@app.post("/api/trades/{trade_id}/image", response_model=Trade, response_model_by_alias=True, tags=["Images"])
async def upload_trade_image(trade_id: int, file: UploadFile = File(...)):
    """
    Завантажити зображення для угоди.
    Підтримує кілька зображень - нові додаються до існуючих.
    """
    # Перевіряємо існування угоди
    df = database.get_all_trades()
    trade_row = df[df['id'] == trade_id]
    
    if trade_row.empty:
        raise HTTPException(status_code=404, detail=f"Угоду з ID {trade_id} не знайдено")
    
    trade = df_row_to_trade(trade_row.iloc[0])
    
    # Перевіряємо тип файлу
    allowed_types = ["image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400, 
            detail=f"Непідтримуваний тип файлу. Дозволено: {', '.join(allowed_types)}"
        )
    
    # Генеруємо унікальну назву файлу
    file_ext = Path(file.filename).suffix
    new_filename = f"trade_{trade_id}_{uuid.uuid4().hex[:8]}{file_ext}"
    file_path = IMAGES_DIR / new_filename
    
    # Зберігаємо файл
    async with aiofiles.open(file_path, 'wb') as f:
        content = await file.read()
        await f.write(content)
    
    # Додаємо нове зображення до списку існуючих
    existing_images = trade.get('image_filename') or trade.get('image_path') or ''
    if existing_images:
        new_images = f"{existing_images},{new_filename}"
    else:
        new_images = new_filename
    
    # Оновлюємо угоду в БД
    database.update_trade(trade_id, {'image_path': new_images})
    
    # Повертаємо оновлену угоду
    df = database.get_all_trades()
    updated_trade = df[df['id'] == trade_id].iloc[0]
    return Trade(**df_row_to_trade(updated_trade))


@app.get("/api/images/{filename}", tags=["Images"])
async def get_image(filename: str):
    """Отримати зображення за назвою файлу."""
    file_path = IMAGES_DIR / filename
    
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Зображення не знайдено")
    
    return FileResponse(file_path)


@app.delete("/api/trades/{trade_id}/image", response_model=Trade, response_model_by_alias=True, tags=["Images"])
async def delete_trade_image(trade_id: int, filename: Optional[str] = None):
    """
    Видалити зображення угоди.
    Якщо filename вказано - видаляє конкретне зображення.
    Якщо filename не вказано - видаляє всі зображення.
    """
    df = database.get_all_trades()
    trade_row = df[df['id'] == trade_id]
    
    if trade_row.empty:
        raise HTTPException(status_code=404, detail=f"Угоду з ID {trade_id} не знайдено")
    
    trade_data = df_row_to_trade(trade_row.iloc[0])
    current_images = trade_data.get('image_filename') or trade_data.get('image_path') or ''
    
    if filename:
        # Видаляємо конкретне зображення
        image_list = [img.strip() for img in current_images.split(',') if img.strip()]
        
        if filename in image_list:
            # Видаляємо файл
            image_path = IMAGES_DIR / filename
            if image_path.exists():
                os.remove(image_path)
            
            # Оновлюємо список
            image_list.remove(filename)
            new_images = ','.join(image_list)
        else:
            new_images = current_images
    else:
        # Видаляємо всі зображення
        if current_images:
            for img in current_images.split(','):
                img = img.strip()
                if img:
                    image_path = IMAGES_DIR / img
                    if image_path.exists():
                        os.remove(image_path)
        new_images = ''
    
    # Оновлюємо угоду в БД
    database.update_trade(trade_id, {'image_path': new_images})
    
    # Повертаємо оновлену угоду
    df = database.get_all_trades()
    updated_trade = df[df['id'] == trade_id].iloc[0]
    return Trade(**df_row_to_trade(updated_trade))


# ==================== МЕТРИКИ ====================

@app.get("/api/metrics", response_model=PortfolioMetrics, tags=["Metrics"])
async def get_metrics(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """
    Отримати метрики портфеля з опціональними фільтрами.
    
    Метрики включають:
    - NAV та доходність
    - Max Drawdown (портфель та бенчмарк)
    - Beta (β)
    - Expected Return (CAPM)
    - Information Ratio
    - Sharpe Ratio
    - Sortino Ratio
    """
    try:
        # Розраховуємо initial_balance на основі обраних портфелів
        initial_balance = get_initial_balance_for_portfolios(portfolio_id)
        
        analyzer = PortfolioAnalyzer(
            initial_balance=initial_balance,
            risk_free_rate=settings.risk_free_rate
        )
        
        # Оновлюємо BTC дані до поточної дати
        try:
            analyzer.refresh_benchmark_data()
        except Exception as e:
            print(f"Warning: Failed to refresh BTC data: {e}")
        
        # Отримуємо угоди з SQLite як DataFrame
        df = database.get_all_trades()
        
        if not df.empty:
            # Застосовуємо фільтри через загальну функцію
            df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
        
        # Конвертуємо DataFrame в список Trade об'єктів для portfolio_analyzer
        trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
        
        return analyzer.calculate_metrics(trades_list)
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise


@app.get("/api/equity-curve", response_model=List[EquityCurvePoint], response_model_by_alias=True, tags=["Metrics"])
async def get_equity_curve(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """
    Отримати дані для графіка кривої капіталу.
    
    Включає:
    - Історичні значення NAV
    - High Water Mark
    - Drawdown
    - Доходність BTC (бенчмарк)
    """
    try:
        # Розраховуємо initial_balance на основі обраних портфелів
        initial_balance = get_initial_balance_for_portfolios(portfolio_id)
        
        analyzer = PortfolioAnalyzer(
            initial_balance=initial_balance,
            risk_free_rate=settings.risk_free_rate
        )
        
        df = database.get_all_trades()
        
        if not df.empty:
            df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
        
        trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
        
        return analyzer.get_equity_curve(trades_list)
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise


@app.get("/api/charts/alpha-curve", tags=["Charts"])
async def get_alpha_curve(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати дані для Alpha Curve (Excess Return Chart)."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_alpha_curve(trades_list)


@app.get("/api/charts/drawdown", tags=["Charts"])
async def get_drawdown_chart(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати дані для Drawdown Chart (Underwater Chart)."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_drawdown_chart(trades_list)


@app.get("/api/charts/rolling-metrics", tags=["Charts"])
async def get_rolling_metrics(
    window: int = Query(30, ge=5, le=90, description="Розмір вікна (днів)"),
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати дані для Rolling Metrics (Beta, Correlation, Sharpe)."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_rolling_metrics(trades_list, window=window)


@app.get("/api/charts/daily-returns", tags=["Charts"])
async def get_daily_returns(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати дані для Daily Returns Chart (Volatility Chart)."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_daily_returns(trades_list)


@app.get("/api/charts/rolling-win-rate", tags=["Charts"])
async def get_rolling_win_rate(
    window: int = Query(20, ge=5, le=50, description="Розмір вікна (кількість трейдів)"),
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати дані для Rolling Win Rate Chart."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_rolling_win_rate(trades_list, window=window)


@app.get("/api/charts/r-multiple-distribution", tags=["Charts"])
async def get_r_multiple_distribution(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати дані для R-Multiple Distribution Chart."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_r_multiple_distribution(trades_list)


@app.get("/api/charts/risk-adjusted-comparison", tags=["Charts"])
async def get_risk_adjusted_comparison(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати дані для Risk-Adjusted Metrics Comparison (Sharpe/Sortino)."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_risk_adjusted_comparison(trades_list)


@app.get("/api/charts/nav-history", tags=["Charts"])
async def get_nav_history(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати історію NAV (Net Asset Value)."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_nav_history(trades_list)


@app.get("/api/charts/rolling-information-ratio", tags=["Charts"])
async def get_rolling_information_ratio(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None),
    window: int = Query(20, ge=5, le=50)
):
    """Отримати Rolling Information Ratio."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_rolling_information_ratio(trades_list, window)


@app.get("/api/charts/expected-vs-actual-return", tags=["Charts"])
async def get_expected_vs_actual_return(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати порівняння Expected vs Actual Return."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_expected_vs_actual_return(trades_list)


@app.get("/api/charts/comparative-drawdown", tags=["Charts"])
async def get_comparative_drawdown(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати порівняльні просадки Portfolio vs BTC."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_comparative_drawdown(trades_list)


@app.get("/api/charts/nav-vs-high-watermark", tags=["Charts"])
async def get_nav_vs_high_watermark(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """Отримати NAV vs High Watermark."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_nav_vs_high_watermark(trades_list)


@app.get("/api/charts/rolling-tracking-error", tags=["Charts"])
async def get_rolling_tracking_error(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None),
    window: int = Query(20, ge=5, le=50)
):
    """Отримати Rolling Tracking Error."""
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    try:
        analyzer.refresh_benchmark_data()
    except Exception as e:
        print(f"Warning: Failed to refresh BTC data: {e}")
    
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_rolling_tracking_error(trades_list, window)


@app.get("/api/assets-exposure", response_model=List[AssetsExposure], response_model_by_alias=True, tags=["Metrics"])
async def get_assets_exposure(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    direction: Optional[TradeDirection] = None,
    status: Optional[List[TradeStatus]] = Query(None),
    pair: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    portfolio_id: Optional[List[int]] = Query(None)
):
    """
    Отримати статистику експозиції по активах (парах).
    
    Повертає Long/Short розподіл та прибутки по кожній парі.
    """
    analyzer = get_analyzer_for_portfolios(portfolio_id)
    # Отримуємо угоди з SQLite як DataFrame
    df = database.get_all_trades()
    df = apply_trade_filters(df, type, style, direction, status, pair, date_from, date_to, portfolio_id)
    
    # Конвертуємо DataFrame в список Trade об'єктів
    trades_list = [Trade(**df_row_to_trade(row)) for _, row in df.iterrows()] if not df.empty else []
    
    return analyzer.get_assets_exposure(trades_list)


# ==================== ENUM VALUES ====================

@app.get("/api/enums/types", response_model=List[str], tags=["Enums"])
async def get_trade_types():
    """Отримати список типів угод."""
    return [t.value for t in TradeType]


@app.get("/api/enums/styles", response_model=List[str], tags=["Enums"])
async def get_trade_styles():
    """Отримати список стилів угод."""
    return [s.value for s in TradeStyle]


@app.get("/api/enums/directions", response_model=List[str], tags=["Enums"])
async def get_trade_directions():
    """Отримати список напрямків угод."""
    return [d.value for d in TradeDirection]


@app.get("/api/enums/statuses", response_model=List[str], tags=["Enums"])
async def get_trade_statuses():
    """Отримати список статусів угод."""
    return [s.value for s in TradeStatus]


# ==================== BTC DATA MANAGEMENT ====================

@app.post("/api/btc/refresh", tags=["BTC Data"])
async def refresh_btc_data(analyzer: PortfolioAnalyzer = Depends(get_analyzer)):
    """
    Примусово оновити дані BTC до поточної дати.
    Корисно для оновлення кешу вручну.
    """
    try:
        analyzer.refresh_benchmark_data()
        
        # Перевіряємо скільки днів завантажено
        import pandas as pd
        from pathlib import Path
        cache_file = Path("btc_cache.csv")
        
        if cache_file.exists():
            cache = pd.read_csv(cache_file)
            last_date = cache['date'].max()
            total_days = len(cache)
            
            return {
                "status": "success",
                "message": "BTC data refreshed successfully",
                "total_days": total_days,
                "last_date": last_date
            }
        else:
            return {
                "status": "success",
                "message": "BTC data refreshed, but cache not found"
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to refresh BTC data: {str(e)}")


@app.get("/api/btc/status", tags=["BTC Data"])
async def get_btc_status():
    """
    Отримати статус BTC кешу.
    """
    try:
        import pandas as pd
        from pathlib import Path
        from datetime import date
        
        cache_file = Path("btc_cache.csv")
        
        if not cache_file.exists():
            return {
                "status": "empty",
                "message": "BTC cache file not found",
                "needs_refresh": True
            }
        
        cache = pd.read_csv(cache_file)
        cache['date'] = pd.to_datetime(cache['date'])
        
        first_date = cache['date'].min().date()
        last_date = cache['date'].max().date()
        total_days = len(cache)
        today = date.today()
        
        needs_refresh = last_date < today
        days_behind = (today - last_date).days if needs_refresh else 0
        
        # Остання ціна
        last_price = cache['price'].iloc[-1]
        
        return {
            "status": "ok" if not needs_refresh else "outdated",
            "first_date": str(first_date),
            "last_date": str(last_date),
            "total_days": total_days,
            "last_price": round(last_price, 2),
            "needs_refresh": needs_refresh,
            "days_behind": days_behind,
            "cache_file": str(cache_file)
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e)
        }


# ==================== HEALTH CHECK ====================

@app.get("/api/health", tags=["Health"])
async def health_check():
    """Перевірка стану API."""
    df = database.get_all_trades()
    return {
        "status": "healthy",
        "trades_count": len(df),
        "database": str(database.DB_PATH),
        "settings": settings.model_dump()
    }


# ==================== ROOT ====================

@app.get("/", tags=["Root"])
async def root():
    """Кореневий endpoint."""
    return {
        "message": "Trading Journal API",
        "docs": "/docs",
        "version": "1.0.0"
    }


# ==================== EXPORT/IMPORT ====================

@app.delete("/api/clear-database", tags=["Export/Import"])
async def clear_database():
    """
    Очистити всю базу даних (видалити всі трейди та фото).
    УВАГА: Ця операція незворотна!
    """
    try:
        # Отримуємо всі трейди для видалення фото
        df = database.get_all_trades()
        
        stats = {
            'trades_deleted': len(df),
            'images_deleted': 0
        }
        
        # Видаляємо всі фото
        for _, trade in df.iterrows():
            image_filename = trade.get('image_path')
            if image_filename:
                image_path = IMAGES_DIR / image_filename
                if image_path.exists():
                    os.remove(image_path)
                    stats['images_deleted'] += 1
        
        # Очищаємо таблицю trades
        with database.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM trades")
            cursor.execute("DELETE FROM sqlite_sequence WHERE name='trades'")  # Reset auto-increment
        
        return {
            "success": True,
            "message": "База даних успішно очищена",
            "stats": stats
        }
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Помилка очищення БД: {str(e)}")


@app.get("/api/export-trades", tags=["Export/Import"])
async def export_trades(
    type: Optional[List[TradeType]] = Query(None),
    style: Optional[List[TradeStyle]] = Query(None),
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    nickname: Optional[str] = Query(None, description="User nickname for config export"),
    language: Optional[str] = Query(None, description="User language for config export")
):
    """
    Експортувати трейди з фото у ZIP архів.
    
    Повертає ZIP файл з:
    - trades.csv - всі трейди
    - images/ - папка з фото
    - portfolios.json - портфелі
    - user_config.json - налаштування користувача
    """
    try:
        # Підготовка фільтрів
        filters = {}
        if type is not None and isinstance(type, list) and len(type) > 0:
            filters['type'] = [t.value for t in type]
        if style is not None and isinstance(style, list) and len(style) > 0:
            filters['style'] = [s.value for s in style]
        if date_from is not None:
            filters['date_from'] = str(date_from)
        if date_to is not None:
            filters['date_to'] = str(date_to)
        
        # Підготовка user_config
        user_config = {}
        if nickname is not None:
            user_config['nickname'] = nickname
        if language is not None:
            user_config['language'] = language
        
        # Експорт
        zip_path, stats = export_import_service.export_trades_to_zip(
            filters=filters,
            user_config=user_config if user_config else None
        )
        
        # Повертаємо файл
        return FileResponse(
            path=zip_path,
            filename=f"trades_export_{stats['export_timestamp']}.zip",
            media_type="application/zip",
            headers={
                "X-Export-Stats": str(stats)
            }
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Помилка експорту: {str(e)}")


@app.post("/api/import-trades", tags=["Export/Import"])
async def import_trades(
    file: UploadFile = File(...),
    overwrite_existing: bool = Query(False, description="Чи перезаписувати існуючі трейди")
):
    """
    Імпортувати трейди з фото з ZIP архіву.
    
    Очікує ZIP файл зі структурою:
    - trades.csv - всі трейди
    - images/ - папка з фото
    
    Параметри:
    - overwrite_existing: False - пропускати дублікати, True - оновлювати існуючі
    """
    try:
        # Перевіряємо тип файлу
        if not file.filename.endswith('.zip'):
            raise HTTPException(
                status_code=400,
                detail="Підтримується тільки ZIP формат"
            )
        
        # Зберігаємо завантажений файл тимчасово
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        temp_zip_path = TEMP_DIR / f"upload_{timestamp}.zip"
        
        async with aiofiles.open(temp_zip_path, 'wb') as f:
            content = await file.read()
            await f.write(content)
        
        # Імпорт
        stats = export_import_service.import_trades_from_zip(
            zip_path=str(temp_zip_path),
            overwrite_existing=overwrite_existing
        )
        
        # Видаляємо тимчасовий файл
        if temp_zip_path.exists():
            os.remove(temp_zip_path)
        
        return {
            "success": True,
            "message": f"Імпорт завершено успішно",
            "stats": stats
        }
        
    except FileNotFoundError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        import traceback
        traceback.print_exc()
        # Cleanup on error
        if 'temp_zip_path' in locals() and temp_zip_path.exists():
            os.remove(temp_zip_path)
        raise HTTPException(status_code=500, detail=f"Помилка імпорту: {str(e)}")

