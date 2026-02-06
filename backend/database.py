"""
SQLite database manager for Trading Journal
Provides CRUD operations while maintaining compatibility with pandas DataFrames
"""

import sqlite3
import pandas as pd
from pathlib import Path
from typing import List, Dict, Optional
from contextlib import contextmanager

# Database file path
DB_PATH = Path(__file__).parent / "trading_journal.db"


@contextmanager
def get_connection():
    """Context manager for database connections"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # Enable column access by name
    try:
        yield conn
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()


def init_database():
    """Initialize database schema with indices"""
    with get_connection() as conn:
        cursor = conn.cursor()
        
        # Portfolios table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS portfolios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                initial_capital REAL NOT NULL DEFAULT 0,
                description TEXT,
                is_active INTEGER DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        # Main trades table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS trades (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                pair TEXT NOT NULL,
                type TEXT,
                style TEXT,
                direction TEXT,
                status TEXT,
                risk_amount REAL,
                profit_amount REAL,
                rr_ratio REAL,
                notes TEXT,
                image_path TEXT,
                portfolio_id INTEGER,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (portfolio_id) REFERENCES portfolios(id) ON DELETE SET NULL
            )
        """)
        
        # Indices for fast queries
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_date ON trades(date)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_pair ON trades(pair)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_status ON trades(status)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_direction ON trades(direction)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_portfolio_id ON trades(portfolio_id)")
        
        # Check if portfolio_id column exists in trades, if not add it
        cursor.execute("PRAGMA table_info(trades)")
        columns = [col[1] for col in cursor.fetchall()]
        if 'portfolio_id' not in columns:
            cursor.execute("ALTER TABLE trades ADD COLUMN portfolio_id INTEGER REFERENCES portfolios(id) ON DELETE SET NULL")
            print("Added portfolio_id column to trades table")
        
        if 'entry_price' not in columns:
            cursor.execute("ALTER TABLE trades ADD COLUMN entry_price REAL")
            print("Added entry_price column to trades table")
        
        if 'exit_price' not in columns:
            cursor.execute("ALTER TABLE trades ADD COLUMN exit_price REAL")
            print("Added exit_price column to trades table")
        
        conn.commit()
        print(f"Database initialized at: {DB_PATH}")


def get_all_trades(filters: Optional[Dict] = None) -> pd.DataFrame:
    """
    Fetch all trades as pandas DataFrame
    Returns same structure as CSV version for compatibility
    
    Args:
        filters: Optional dict with filters (type, style, date_from, date_to, portfolio_id)
    """
    with get_connection() as conn:
        query = """
            SELECT 
                t.id,
                t.date,
                t.pair,
                t.type,
                t.style,
                t.direction,
                t.status,
                t.risk_amount,
                t.profit_amount,
                t.rr_ratio,
                t.notes,
                t.image_path,
                t.portfolio_id,
                t.entry_price,
                t.exit_price,
                p.name as portfolio_name,
                p.initial_capital as portfolio_initial_capital
            FROM trades t
            LEFT JOIN portfolios p ON t.portfolio_id = p.id
            WHERE 1=1
        """
        params = []
        
        # Apply filters if provided
        if filters:
            if 'type' in filters and filters['type']:
                types = filters['type'] if isinstance(filters['type'], list) else [filters['type']]
                placeholders = ','.join(['?' for _ in types])
                query += f" AND t.type IN ({placeholders})"
                params.extend(types)
            
            if 'style' in filters and filters['style']:
                styles = filters['style'] if isinstance(filters['style'], list) else [filters['style']]
                placeholders = ','.join(['?' for _ in styles])
                query += f" AND t.style IN ({placeholders})"
                params.extend(styles)
            
            if 'date_from' in filters and filters['date_from']:
                query += " AND t.date >= ?"
                params.append(filters['date_from'])
            
            if 'date_to' in filters and filters['date_to']:
                query += " AND t.date <= ?"
                params.append(filters['date_to'])
            
            if 'portfolio_id' in filters and filters['portfolio_id']:
                query += " AND t.portfolio_id = ?"
                params.append(filters['portfolio_id'])
        
        query += " ORDER BY date ASC"
        
        df = pd.read_sql_query(query, conn, params=params)
        
        # Залишаємо date як строку для сумісності з Pydantic
        # FastAPI/Pydantic автоматично конвертує строки у date
        if not df.empty and 'date' in df.columns:
            # Конвертуємо Timestamp в строку 'YYYY-MM-DD'
            df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
        
        return df


def get_trade_by_id(trade_id: int) -> Optional[Dict]:
    """
    Get single trade by ID
    
    Args:
        trade_id: Trade ID
        
    Returns:
        Dict with trade data or None if not found
    """
    df = get_all_trades()
    trade_row = df[df['id'] == trade_id]
    
    if trade_row.empty:
        return None
    
    return trade_row.iloc[0].to_dict()


def get_trades_filtered(
    pair: Optional[str] = None,
    direction: Optional[str] = None,
    status: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
) -> pd.DataFrame:
    """Fetch trades with filters"""
    with get_connection() as conn:
        query = "SELECT * FROM trades WHERE 1=1"
        params = []
        
        if pair:
            query += " AND pair = ?"
            params.append(pair)
        if direction:
            query += " AND direction = ?"
            params.append(direction)
        if status:
            query += " AND status = ?"
            params.append(status)
        if start_date:
            query += " AND date >= ?"
            params.append(start_date)
        if end_date:
            query += " AND date <= ?"
            params.append(end_date)
        
        query += " ORDER BY date ASC"
        
        df = pd.read_sql_query(query, conn, params=params)
        if not df.empty and 'date' in df.columns:
            df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
        
        return df


def add_trade(trade_data: Dict) -> int:
    """
    Add new trade to database
    Returns: trade_id
    """
    with get_connection() as conn:
        cursor = conn.cursor()
        
        cursor.execute("""
            INSERT INTO trades (
                date, pair, type, style, direction, status,
                risk_amount, profit_amount, rr_ratio, notes, image_path, portfolio_id,
                entry_price, exit_price
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            trade_data.get('date'),
            trade_data.get('pair'),
            trade_data.get('type'),
            trade_data.get('style'),
            trade_data.get('direction'),
            trade_data.get('status'),
            trade_data.get('risk_amount'),
            trade_data.get('profit_amount'),
            trade_data.get('rr_ratio'),
            trade_data.get('notes'),
            trade_data.get('image_path'),
            trade_data.get('portfolio_id'),
            trade_data.get('entry_price'),
            trade_data.get('exit_price')
        ))
        
        return cursor.lastrowid


def update_trade(trade_id: int, trade_data: Dict) -> bool:
    """
    Update existing trade (only provided fields)
    Returns: True if successful
    """
    if not trade_data:
        return False
    
    with get_connection() as conn:
        cursor = conn.cursor()
        
        # Будуємо динамічний UPDATE запит тільки для наданих полів
        set_clauses = []
        values = []
        
        for key, value in trade_data.items():
            set_clauses.append(f"{key} = ?")
            values.append(value)
        
        # Додаємо updated_at
        set_clauses.append("updated_at = CURRENT_TIMESTAMP")
        
        # Додаємо trade_id в кінець для WHERE
        values.append(trade_id)
        
        query = f"UPDATE trades SET {', '.join(set_clauses)} WHERE id = ?"
        
        cursor.execute(query, values)
        
        return cursor.rowcount > 0


def delete_trade(trade_id: int) -> bool:
    """
    Delete trade by id
    Returns: True if successful
    """
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM trades WHERE id = ?", (trade_id,))
        return cursor.rowcount > 0


def get_unique_values(column: str) -> List[str]:
    """Get unique values for a column (for filters)"""
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(f"SELECT DISTINCT {column} FROM trades WHERE {column} IS NOT NULL ORDER BY {column}")
        return [row[0] for row in cursor.fetchall()]


def backup_to_csv(csv_path: Path):
    """Export database to CSV for backup"""
    df = get_all_trades()
    df.to_csv(csv_path, index=False)
    print(f"✅ Backup created: {csv_path}")


# ==================== ПОРТФЕЛІ ====================

def get_all_portfolios() -> List[Dict]:
    """Отримати всі портфелі з обчисленими метриками"""
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                p.id,
                p.name,
                p.initial_capital,
                p.description,
                p.is_active,
                p.created_at,
                COALESCE(SUM(t.profit_amount), 0) as total_profit,
                COUNT(t.id) as total_trades
            FROM portfolios p
            LEFT JOIN trades t ON t.portfolio_id = p.id
            GROUP BY p.id
            ORDER BY p.created_at DESC
        """)
        
        portfolios = []
        for row in cursor.fetchall():
            portfolio = dict(row)
            portfolio['is_active'] = bool(portfolio['is_active'])
            portfolio['current_capital'] = portfolio['initial_capital'] + portfolio['total_profit']
            portfolios.append(portfolio)
        
        return portfolios


def get_portfolio_by_id(portfolio_id: int) -> Optional[Dict]:
    """Отримати портфель за ID"""
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                p.id,
                p.name,
                p.initial_capital,
                p.description,
                p.is_active,
                p.created_at,
                COALESCE(SUM(t.profit_amount), 0) as total_profit,
                COUNT(t.id) as total_trades
            FROM portfolios p
            LEFT JOIN trades t ON t.portfolio_id = p.id
            WHERE p.id = ?
            GROUP BY p.id
        """, (portfolio_id,))
        
        row = cursor.fetchone()
        if row:
            portfolio = dict(row)
            portfolio['is_active'] = bool(portfolio['is_active'])
            portfolio['current_capital'] = portfolio['initial_capital'] + portfolio['total_profit']
            return portfolio
        return None


def create_portfolio(data: Dict) -> int:
    """Створити новий портфель"""
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO portfolios (name, initial_capital, description, is_active)
            VALUES (?, ?, ?, ?)
        """, (
            data['name'],
            data['initial_capital'],
            data.get('description'),
            1 if data.get('is_active', True) else 0
        ))
        return cursor.lastrowid


def update_portfolio(portfolio_id: int, data: Dict) -> bool:
    """Оновити портфель"""
    if not data:
        return False
    
    with get_connection() as conn:
        cursor = conn.cursor()
        
        set_clauses = []
        values = []
        
        for key, value in data.items():
            if key == 'is_active':
                set_clauses.append(f"{key} = ?")
                values.append(1 if value else 0)
            else:
                set_clauses.append(f"{key} = ?")
                values.append(value)
        
        set_clauses.append("updated_at = CURRENT_TIMESTAMP")
        values.append(portfolio_id)
        
        query = f"UPDATE portfolios SET {', '.join(set_clauses)} WHERE id = ?"
        cursor.execute(query, values)
        
        return cursor.rowcount > 0


def delete_portfolio(portfolio_id: int) -> bool:
    """Видалити портфель (трейди залишаться без прив'язки)"""
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM portfolios WHERE id = ?", (portfolio_id,))
        return cursor.rowcount > 0


# Initialize database on module import
if not DB_PATH.exists():
    init_database()
