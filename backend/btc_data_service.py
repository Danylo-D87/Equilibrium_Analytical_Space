"""
BTC Data Service - отримання та кешування історичних даних Bitcoin
"""
import ccxt
import pandas as pd
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Optional
import json
from .timezone_utils import get_current_date_kyiv, datetime_to_kyiv, KYIV_TZ


class BTCDataService:
    """
    Сервіс для отримання історичних даних BTC-USDT з Binance (через ccxt).
    Включає кешування в файл для мінімізації API запитів.
    """
    
    def __init__(self, cache_file: str = "btc_cache.csv"):
        """
        Ініціалізація сервісу.
        
        Args:
            cache_file: Шлях до файлу кешу
        """
        self.cache_file = Path(cache_file)
        self.exchange = ccxt.binance({
            'enableRateLimit': True,  # Автоматичний rate limiting
            'options': {'defaultType': 'spot'}
        })
    
    def get_btc_data(
        self,
        start_date: date,
        end_date: Optional[date] = None
    ) -> pd.DataFrame:
        """
        Отримує дані BTC з кешу або API.
        
        Args:
            start_date: Початкова дата
            end_date: Кінцева дата (за замовчуванням - сьогодні за київським часом)
            
        Returns:
            DataFrame з колонками: date, price
        """
        if end_date is None:
            end_date = get_current_date_kyiv()
        
        # Завантажуємо кеш
        cached_data = self._load_cache()
        
        # Перевіряємо, чи потрібно оновити кеш
        needs_update, missing_start, missing_end = self._check_cache_coverage(
            cached_data, start_date, end_date
        )
        
        if needs_update:
            # Завантажуємо відсутні дані
            new_data = self._fetch_from_api(missing_start, missing_end)
            
            # Об'єднуємо з кешем
            if cached_data is not None and not cached_data.empty:
                if not new_data.empty:
                    cached_data = pd.concat([cached_data, new_data], ignore_index=True)
                    cached_data = cached_data.drop_duplicates(subset=['date']).sort_values('date')
            else:
                cached_data = new_data
            
            # Зберігаємо оновлений кеш
            if not cached_data.empty:
                self._save_cache(cached_data)
        
        # Повертаємо потрібний діапазон
        if cached_data is None or cached_data.empty:
            return pd.DataFrame(columns=['date', 'price'])
        
        mask = (cached_data['date'].dt.date >= start_date) & (cached_data['date'].dt.date <= end_date)
        return cached_data[mask].copy().reset_index(drop=True)
    
    def _load_cache(self) -> Optional[pd.DataFrame]:
        """
        Завантажує дані з файлу кешу.
        
        Returns:
            DataFrame з кешованими даними або None
        """
        if not self.cache_file.exists():
            return None
        
        try:
            df = pd.read_csv(self.cache_file)
            df['date'] = pd.to_datetime(df['date'], utc=True).dt.tz_convert(KYIV_TZ)
            return df
        except Exception as e:
            print(f"Warning: Failed to load cache: {e}")
            return None
    
    def _save_cache(self, data: pd.DataFrame) -> None:
        """
        Зберігає дані в файл кешу.
        
        Args:
            data: DataFrame для збереження
        """
        try:
            data.to_csv(self.cache_file, index=False)
        except Exception as e:
            print(f"Warning: Failed to save cache: {e}")
    
    def _check_cache_coverage(
        self,
        cached_data: Optional[pd.DataFrame],
        start_date: date,
        end_date: date
    ) -> tuple[bool, Optional[date], Optional[date]]:
        """
        Перевіряє, чи покриває кеш потрібний діапазон дат.
        
        Args:
            cached_data: Кешовані дані
            start_date: Початкова дата запиту
            end_date: Кінцева дата запиту
            
        Returns:
            (needs_update, missing_start, missing_end)
        """
        if cached_data is None or cached_data.empty:
            return True, start_date, end_date
        
        cached_start = cached_data['date'].min().date()
        cached_end = cached_data['date'].max().date()
        
        # Перевіряємо, чи потрібно оновити до сьогоднішнього дня (за київським часом)
        today_kyiv = get_current_date_kyiv()
        if cached_end < today_kyiv - timedelta(days=1):
            # Кеш застарів, оновлюємо з наступного дня після останнього кешу
            return True, cached_end + timedelta(days=1), today_kyiv
        
        # Перевіряємо, чи є всі потрібні дані
        if start_date < cached_start:
            # Потрібні старіші дані
            return True, start_date, cached_start - timedelta(days=1)
        
        if end_date > cached_end:
            # Потрібні новіші дані
            return True, cached_end + timedelta(days=1), end_date
        
        # Кеш повністю покриває потрібний діапазон
        return False, None, None
    
    def _fetch_from_api(
        self,
        start_date: date,
        end_date: date
    ) -> pd.DataFrame:
        """
        Завантажує дані з Binance API через ccxt.
        
        Args:
            start_date: Початкова дата
            end_date: Кінцева дата
            
        Returns:
            DataFrame з даними BTC
        """
        try:
            # Конвертуємо дати в timestamps (мілісекунди)
            since = int(datetime.combine(start_date, datetime.min.time()).timestamp() * 1000)
            end_ts = int(datetime.combine(end_date, datetime.min.time()).timestamp() * 1000)
            
            all_candles = []
            current_since = since
            
            print(f"Fetching BTC data from Binance: {start_date} to {end_date}")
            
            # Завантажуємо дані порціями (Binance повертає max 1000 свічок за запит)
            while current_since < end_ts:
                candles = self.exchange.fetch_ohlcv(
                    symbol='BTC/USDT',
                    timeframe='1d',
                    since=current_since,
                    limit=1000
                )
                
                if not candles:
                    break
                
                all_candles.extend(candles)
                
                # Оновлюємо since для наступного запиту
                current_since = candles[-1][0] + 86400000  # +1 день в мс
                
                # Якщо отримали менше 1000, то це останній батч
                if len(candles) < 1000:
                    break
            
            if not all_candles:
                print("Warning: No data received from API")
                return pd.DataFrame(columns=['date', 'price'])
            
            # Конвертуємо в DataFrame
            df = pd.DataFrame(all_candles, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
            # Конвертуємо UTC timestamp в київський час
            df['date'] = pd.to_datetime(df['timestamp'], unit='ms', utc=True).dt.tz_convert(KYIV_TZ)
            df['price'] = df['close']  # Використовуємо ціну закриття
            
            # Фільтруємо до потрібної дати
            df = df[df['date'].dt.date <= end_date]
            
            result = df[['date', 'price']].copy()
            print(f"Fetched {len(result)} days of BTC data")
            
            return result
            
        except Exception as e:
            print(f"Error fetching BTC data from API: {e}")
            # Fallback до симуляції у разі помилки
            return self._get_fallback_data(start_date, end_date)
    
    def _get_fallback_data(
        self,
        start_date: date,
        end_date: date
    ) -> pd.DataFrame:
        """
        Резервний метод: генерує симульовані дані.
        Використовується тільки якщо API недоступний.
        
        Args:
            start_date: Початкова дата
            end_date: Кінцева дата
            
        Returns:
            DataFrame з симульованими цінами
        """
        import numpy as np
        
        print("Warning: Using fallback simulated BTC data")
        
        dates = pd.date_range(start=start_date, end=end_date, freq='D', tz=KYIV_TZ)
        
        # Симулюємо ціну BTC з волатильністю
        np.random.seed(42)
        initial_price = 40000
        returns = np.random.normal(0.001, 0.03, len(dates))
        prices = initial_price * np.cumprod(1 + returns)
        
        return pd.DataFrame({
            'date': dates,
            'price': prices
        })
    
    def invalidate_cache_after(self, after_date: date) -> None:
        """
        Інвалідує кеш після певної дати.
        Корисно при додаванні нового трейда - примушує оновити дані до сьогодні.
        
        Args:
            after_date: Дата, після якої видалити кеш
        """
        cached_data = self._load_cache()
        
        if cached_data is None or cached_data.empty:
            return
        
        # Залишаємо тільки дані до after_date
        filtered = cached_data[cached_data['date'].dt.date <= after_date]
        
        if not filtered.empty:
            self._save_cache(filtered)
        else:
            # Видаляємо файл кешу
            if self.cache_file.exists():
                self.cache_file.unlink()
    
    def force_refresh(self, check_dates: Optional[tuple[date, date]] = None) -> None:
        """
        Примусово оновлює кеш до поточної дати та перевіряє покриття заданого діапазону.
        
        Args:
            check_dates: Опціональний кортеж (start_date, end_date) для перевірки покриття
        """
        cached_data = self._load_cache()
        today_kyiv = get_current_date_kyiv()
        
        if cached_data is not None and not cached_data.empty:
            cached_start = cached_data['date'].min().date()
            cached_end = cached_data['date'].max().date()
            
            # Список діапазонів для завантаження
            ranges_to_fetch = []
            
            # Перевіряємо, чи потрібно оновити до сьогодні
            if cached_end < today_kyiv - timedelta(days=1):
                ranges_to_fetch.append((cached_end + timedelta(days=1), today_kyiv))
            
            # Перевіряємо, чи потрібно завантажити старіші дані
            if check_dates:
                required_start, required_end = check_dates
                if required_start < cached_start:
                    ranges_to_fetch.append((required_start, cached_start - timedelta(days=1)))
                if required_end > cached_end and required_end > today_kyiv:
                    # Потрібні дані в майбутньому - оновлюємо до required_end
                    if cached_end < required_end:
                        ranges_to_fetch.append((max(cached_end + timedelta(days=1), today_kyiv), required_end))
            
            # Завантажуємо всі відсутні діапазони
            for start, end in ranges_to_fetch:
                new_data = self._fetch_from_api(start, end)
                if not new_data.empty:
                    cached_data = pd.concat([cached_data, new_data], ignore_index=True)
            
            if ranges_to_fetch:
                # Видаляємо дублікати і сортуємо
                cached_data = cached_data.drop_duplicates(subset=['date']).sort_values('date')
                self._save_cache(cached_data)
                print(f"Cache refreshed: now covers {cached_data['date'].min().date()} to {cached_data['date'].max().date()}")
        else:
            # Кеш порожній, завантажуємо останні 365 днів або з check_dates
            if check_dates:
                start = min(check_dates[0], today_kyiv - timedelta(days=365))
                end = max(check_dates[1], today_kyiv)
            else:
                start = today_kyiv - timedelta(days=365)
                end = today_kyiv
            
            data = self._fetch_from_api(start, end)
            if not data.empty:
                self._save_cache(data)
                print(f"Cache initialized with {len(data)} days")
