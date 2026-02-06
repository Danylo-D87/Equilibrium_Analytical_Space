"""
Заповнення БД реалістичними трейдами за 6 місяців з 5 портфелями
"""
import sys
import random
from pathlib import Path
from datetime import datetime, timedelta

sys.path.insert(0, str(Path('.') / 'backend'))

from backend import database

# Налаштування
database.init_database()

# Створення портфелів
print("Створення портфелів...")
portfolios = []
portfolio_configs = [
    {'name': 'Main Account', 'initial_capital': 10000, 'description': 'Основний торговий рахунок'},
    {'name': 'Swing Trading', 'initial_capital': 15000, 'description': 'Довгострокові позиції'},
    {'name': 'Intraday Scalping', 'initial_capital': 8000, 'description': 'Внутрішньоденна торгівля'},
    {'name': 'Options Strategy', 'initial_capital': 12000, 'description': 'Торгівля опціонами'},
    {'name': 'Crypto Portfolio', 'initial_capital': 7000, 'description': 'Криптовалютні активи'}
]

for config in portfolio_configs:
    try:
        # Перевіряємо чи існує портфель з такою назвою
        existing = database.get_all_portfolios()
        portfolio_exists = any(p['name'] == config['name'] for p in existing)
        
        if not portfolio_exists:
            portfolio_id = database.create_portfolio(config)
            portfolios.append(portfolio_id)
            print(f"  ✓ Створено портфель: {config['name']} (ID: {portfolio_id})")
        else:
            existing_portfolio = next(p for p in existing if p['name'] == config['name'])
            portfolios.append(existing_portfolio['id'])
            print(f"  → Портфель вже існує: {config['name']} (ID: {existing_portfolio['id']})")
    except Exception as e:
        print(f"  ✗ Помилка створення портфеля {config['name']}: {e}")

if len(portfolios) == 0:
    print("Помилка: Не вдалось створити жодного портфеля!")
    sys.exit(1)

# Параметри генерації
PAIRS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'ADAUSDT', 'DOTUSDT', 
         'MATICUSDT', 'AVAXUSDT', 'LINKUSDT', 'UNIUSDT', 'ARBUSDT', 'OPUSDT']

# Правильні значення з моделей
TYPES = ['Option', 'Futures']
STYLES = ['Swing', 'Intraday', 'Smart Idea']
DIRECTIONS = ['Long', 'Short']
STATUSES = ['TP', 'SL', 'BE']

# Ваги для статусів (реалістичний win rate ~62-65%)
STATUS_WEIGHTS = [63, 30, 7]  # 63% TP, 30% SL, 7% BE

# Дати за останні 6 місяців (з серпня 2025 до лютого 2026)
end_date = datetime(2026, 2, 2)  # Сьогодні - 2 лютого 2026
start_date = datetime(2025, 8, 1)  # Серпень 2025

def generate_trade_date():
    """Генерує випадкову дату в діапазоні"""
    days_diff = (end_date - start_date).days
    random_days = random.randint(0, days_diff)
    return start_date + timedelta(days=random_days)

def generate_trade(portfolio_id):
    """Генерує один реалістичний трейд для вказаного портфеля"""
    status = random.choices(STATUSES, weights=STATUS_WEIGHTS)[0]
    
    # Реалістичні розміри ризику (0.5% - 2.5% від капіталу портфеля)
    portfolio_data = database.get_portfolio_by_id(portfolio_id)
    portfolio_capital = portfolio_data['initial_capital'] if portfolio_data else 10000
    risk_percentage = random.uniform(0.5, 2.5) / 100
    risk_amount = portfolio_capital * risk_percentage
    
    # R:R від 1.5 до 4.0 (реалістичні цілі)
    rr_ratio = random.uniform(1.5, 4.0)
    
    # Розрахунок профіту в залежності від статусу
    if status == 'TP':
        # Іноді не досягаємо повного R:R (partial profit)
        partial_multiplier = random.uniform(0.7, 1.0)
        profit_amount = risk_amount * rr_ratio * partial_multiplier
    elif status == 'SL':
        # Іноді зупиняємось раніше повного SL
        partial_multiplier = random.uniform(0.5, 1.0)
        profit_amount = -risk_amount * partial_multiplier
    else:  # BE
        # Breakeven з невеликою комісією або невеликим прибутком
        profit_amount = random.uniform(-risk_amount * 0.15, risk_amount * 0.25)
    
    trade = {
        'date': generate_trade_date().strftime('%Y-%m-%d'),
        'pair': random.choice(PAIRS),
        'type': random.choice(TYPES),
        'style': random.choice(STYLES),
        'direction': random.choice(DIRECTIONS),
        'status': status,
        'risk_amount': round(risk_amount, 2),
        'profit_amount': round(profit_amount, 2),
        'rr_ratio': round(rr_ratio, 2),
        'notes': f'Realistic trade data',
        'image_path': None,
        'portfolio_id': portfolio_id
    }
    
    return trade

# Генерація трейдів
print("\nГенерація реалістичних трейдів за 6 місяців...")
print(f"Період: {start_date.strftime('%Y-%m-%d')} - {end_date.strftime('%Y-%m-%d')}")
print(f"Портфелі: {len(portfolios)}")

# Генеруємо різну кількість трейдів на місяць (більш реалістично)
trades_per_month = {
    '2025-08': 42,  # Серпень (початок періоду)
    '2025-09': 48,  # Вересень
    '2025-10': 55,  # Жовтень (найактивніший)
    '2025-11': 52,  # Листопад
    '2025-12': 38,  # Грудень (менше через свята)
    '2026-01': 50,  # Січень (повернення після свят)
    '2026-02': 15,  # Лютий (тільки початок місяця)
}

all_trades = []
for month, count in trades_per_month.items():
    for _ in range(count):
        # Випадково обираємо портфель для трейду
        portfolio_id = random.choice(portfolios)
        trade = generate_trade(portfolio_id)
        # Переконуємось що дата в правильному місяці
        while not trade['date'].startswith(month):
            trade = generate_trade(portfolio_id)
        all_trades.append(trade)

# Сортуємо по даті
all_trades.sort(key=lambda x: x['date'])

# Додаємо в БД
print(f"\nДодаємо {len(all_trades)} трейдів в БД...")
trades_before = len(database.get_all_trades())

for i, trade in enumerate(all_trades, 1):
    trade_id = database.add_trade(trade)
    if i % 20 == 0:
        print(f"  Додано {i}/{len(all_trades)} трейдів...")

trades_after = len(database.get_all_trades())

print(f"\n✓ Готово!")
print(f"  Трейдів було: {trades_before}")
print(f"  Додано: {trades_after - trades_before}")
print(f"  Трейдів стало: {trades_after}")

# Статистика
df = database.get_all_trades()
print(f"\nСтатистика:")
print(f"  TP: {len(df[df['status'] == 'TP'])}")
print(f"  SL: {len(df[df['status'] == 'SL'])}")
print(f"  BE: {len(df[df['status'] == 'BE'])}")
print(f"\n  По типах:")
print(f"\n  По типах:")
print(f"    Option: {len(df[df['type'] == 'Option'])}")
print(f"    Futures: {len(df[df['type'] == 'Futures'])}")
print(f"    Crypto: {len(df[df['type'] == 'Crypto'])}")
print(f"\n  По стилях:")
print(f"    Swing: {len(df[df['style'] == 'Swing'])}")
print(f"    Intraday: {len(df[df['style'] == 'Intraday'])}")
print(f"    Smart Idea: {len(df[df['style'] == 'Smart Idea'])}")

# Статистика по портфелях
print(f"\n  По портфелях:")
for portfolio_id in portfolios:
    portfolio_trades = df[df['portfolio_id'] == portfolio_id]
    portfolio_data = database.get_portfolio_by_id(portfolio_id)
    portfolio_name = portfolio_data['name'] if portfolio_data else f"Portfolio {portfolio_id}"
    portfolio_profit = portfolio_trades['profit_amount'].sum()
    print(f"    {portfolio_name}: {len(portfolio_trades)} трейдів, P&L: ${portfolio_profit:.2f}")

# Загальний прибуток
total_profit = df['profit_amount'].sum()
print(f"\n  Загальний P&L: ${total_profit:.2f}")
