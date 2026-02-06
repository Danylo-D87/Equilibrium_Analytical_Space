"""
Утиліти для роботи з часовими поясами
Використовує часовий пояс Києва (Europe/Kiev) для всіх операцій з датами та часом
"""
from datetime import datetime, date, time
import pytz

# Часовий пояс Києва
KYIV_TZ = pytz.timezone('Europe/Kiev')


def get_current_datetime_kyiv():
    """Отримати поточні дату та час в часовому поясі Києва"""
    return datetime.now(KYIV_TZ)


def get_current_date_kyiv():
    """Отримати поточну дату в часовому поясі Києва"""
    return get_current_datetime_kyiv().date()


def get_today_kyiv_str():
    """Отримати поточну дату в форматі YYYY-MM-DD"""
    return get_current_date_kyiv().isoformat()


def datetime_to_kyiv(dt):
    """
    Конвертувати datetime в часовий пояс Києва
    
    Args:
        dt: datetime об'єкт (може бути naive або aware)
    
    Returns:
        datetime в часовому поясі Києва
    """
    if dt.tzinfo is None:
        # Якщо datetime без timezone info, вважаємо що це UTC
        dt = pytz.UTC.localize(dt)
    return dt.astimezone(KYIV_TZ)


def make_aware_kyiv(dt):
    """
    Зробити naive datetime aware з часовим поясом Києва
    
    Args:
        dt: naive datetime об'єкт
    
    Returns:
        aware datetime в часовому поясі Києва
    """
    if dt.tzinfo is not None:
        return dt.astimezone(KYIV_TZ)
    return KYIV_TZ.localize(dt)


def date_to_datetime_kyiv(d, t=None):
    """
    Конвертувати date в datetime з часовим поясом Києва
    
    Args:
        d: date об'єкт
        t: time об'єкт (за замовчуванням 00:00:00)
    
    Returns:
        aware datetime в часовому поясі Києва
    """
    if t is None:
        t = time(0, 0, 0)
    dt = datetime.combine(d, t)
    return KYIV_TZ.localize(dt)


def format_datetime_kyiv(dt, fmt='%Y-%m-%d %H:%M:%S'):
    """
    Форматувати datetime в строку з урахуванням часового поясу Києва
    
    Args:
        dt: datetime об'єкт
        fmt: формат виводу
    
    Returns:
        відформатована строка
    """
    dt_kyiv = datetime_to_kyiv(dt)
    return dt_kyiv.strftime(fmt)
