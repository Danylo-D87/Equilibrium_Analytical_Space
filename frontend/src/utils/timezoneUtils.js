/**
 * Утиліти для роботи з часовим поясом Києва
 * Використовується для синхронізації з бекендом, який працює в київському часі
 */

const KYIV_TIMEZONE = 'Europe/Kiev';

/**
 * Отримати поточну дату в часовому поясі Києва у форматі YYYY-MM-DD
 * @returns {string} Дата в форматі YYYY-MM-DD
 */
export function getTodayKyiv() {
    const now = new Date();
    // Конвертуємо в київський час
    const kyivTime = new Date(now.toLocaleString('en-US', { timeZone: KYIV_TIMEZONE }));

    const year = kyivTime.getFullYear();
    const month = String(kyivTime.getMonth() + 1).padStart(2, '0');
    const day = String(kyivTime.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

/**
 * Отримати поточну дату та час в часовому поясі Києва
 * @returns {Date} Date об'єкт
 */
export function getNowKyiv() {
    const now = new Date();
    return new Date(now.toLocaleString('en-US', { timeZone: KYIV_TIMEZONE }));
}

/**
 * Форматувати дату в YYYY-MM-DD без зміщення часового поясу
 * @param {Date} date - Date об'єкт
 * @returns {string} Дата в форматі YYYY-MM-DD
 */
export function formatDateLocal(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Форматувати дату та час для відображення
 * @param {string|Date} date - Дата в будь-якому форматі
 * @param {boolean} includeTime - Чи включати час
 * @returns {string} Відформатована дата
 */
export function formatDateTimeKyiv(date, includeTime = false) {
    if (!date) return '';

    const d = typeof date === 'string' ? new Date(date) : date;
    const kyivTime = new Date(d.toLocaleString('en-US', { timeZone: KYIV_TIMEZONE }));

    const options = {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: KYIV_TIMEZONE
    };

    if (includeTime) {
        options.hour = '2-digit';
        options.minute = '2-digit';
        options.second = '2-digit';
    }

    return kyivTime.toLocaleString('uk-UA', options);
}

/**
 * Отримати початок місяця в київському часовому поясі
 * @param {Date} date - Date об'єкт (за замовчуванням сьогодні)
 * @returns {string} Дата початку місяця в форматі YYYY-MM-DD
 */
export function getMonthStartKyiv(date = null) {
    const d = date || getNowKyiv();
    const year = d.getFullYear();
    const month = d.getMonth();
    const monthStart = new Date(year, month, 1);
    return formatDateLocal(monthStart);
}

/**
 * Отримати початок року в київському часовому поясі
 * @param {Date} date - Date об'єкт (за замовчуванням сьогодні)
 * @returns {string} Дата початку року в форматі YYYY-MM-DD
 */
export function getYearStartKyiv(date = null) {
    const d = date || getNowKyiv();
    const year = d.getFullYear();
    const yearStart = new Date(year, 0, 1);
    return formatDateLocal(yearStart);
}
