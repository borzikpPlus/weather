// Helper Functions - Formatting, date/time, etc.

/**
 * Format date according to locale
 * @param {Date|string|number} date - Date object, ISO string, or timestamp
 * @param {string} locale - Locale code (e.g., 'en', 'ru', 'uk')
 * @param {object} options - Intl.DateTimeFormat options
 * @returns {string} Formatted date
 */
export function formatDate(date, locale = 'ru', options = {}) {
    const defaultOptions = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    };

    try {
        const dateObj = date instanceof Date ? date : new Date(date);
        return new Intl.DateTimeFormat(locale, { ...defaultOptions, ...options })
            .format(dateObj);
    } catch (error) {
        console.error('Error formatting date:', error);
        return String(date);
    }
}

/**
 * Format short date (for forecast cards)
 * @param {Date|string|number} date - Date
 * @param {string} locale - Locale code
 * @returns {string} Formatted date (e.g., "24 дек")
 */
export function formatShortDate(date, locale = 'ru') {
    const options = {
        month: 'short',
        day: 'numeric'
    };

    try {
        const dateObj = date instanceof Date ? date : new Date(date);
        return new Intl.DateTimeFormat(locale, options).format(dateObj);
    } catch (error) {
        console.error('Error formatting short date:', error);
        return '';
    }
}

/**
 * Get day of week name
 * @param {Date|string|number} date - Date
 * @param {string} locale - Locale code
 * @param {boolean} short - Use short format (Mon vs Monday)
 * @returns {string} Day name
 */
export function getDayName(date, locale = 'ru', short = false) {
    const options = {
        weekday: short ? 'short' : 'long'
    };

    try {
        const dateObj = date instanceof Date ? date : new Date(date);
        return new Intl.DateTimeFormat(locale, options).format(dateObj);
    } catch (error) {
        console.error('Error getting day name:', error);
        return '';
    }
}

/**
 * Format time (hours:minutes)
 * @param {Date|string|number} date - Date
 * @param {string} locale - Locale code
 * @returns {string} Formatted time (e.g., "14:30")
 */
export function formatTime(date, locale = 'ru') {
    const options = {
        hour: '2-digit',
        minute: '2-digit'
    };

    try {
        const dateObj = date instanceof Date ? date : new Date(date);
        return new Intl.DateTimeFormat(locale, options).format(dateObj);
    } catch (error) {
        console.error('Error formatting time:', error);
        return '';
    }
}

/**
 * Format number according to locale
 * @param {number} number - Number to format
 * @param {string} locale - Locale code
 * @param {object} options - Intl.NumberFormat options
 * @returns {string} Formatted number
 */
export function formatNumber(number, locale = 'ru', options = {}) {
    try {
        return new Intl.NumberFormat(locale, options).format(number);
    } catch (error) {
        console.error('Error formatting number:', error);
        return String(number);
    }
}

/**
 * Debounce function - delays execution
 * @param {function} func - Function to debounce
 * @param {number} wait - Delay in milliseconds
 * @returns {function} Debounced function
 */
export function debounce(func, wait = 300) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Throttle function - limits execution frequency
 * @param {function} func - Function to throttle
 * @param {number} limit - Time limit in milliseconds
 * @returns {function} Throttled function
 */
export function throttle(func, limit = 300) {
    let inThrottle;
    return function executedFunction(...args) {
        if (!inThrottle) {
            func(...args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

/**
 * Capitalize first letter
 * @param {string} str - String to capitalize
 * @returns {string} Capitalized string
 */
export function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Generate unique ID
 * @returns {string} Unique ID
 */
export function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Check if element is in viewport
 * @param {HTMLElement} element - DOM element
 * @returns {boolean} Is in viewport
 */
export function isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
}

/**
 * Get weather icon URL from code
 * @param {string} iconCode - OpenWeatherMap icon code
 * @param {string} size - Icon size ('2x' or '4x')
 * @returns {string} Icon URL
 */
export function getWeatherIconUrl(iconCode, size = '2x') {
    return `https://openweathermap.org/img/wn/${iconCode}@${size}.png`;
}

/**
 * Convert temperature between units
 * @param {number} temp - Temperature value
 * @param {string} from - From unit ('c' or 'f')
 * @param {string} to - To unit ('c' or 'f')
 * @returns {number} Converted temperature
 */
export function convertTemperature(temp, from = 'c', to = 'c') {
    if (from === to) return temp;

    if (from === 'c' && to === 'f') {
        return (temp * 9/5) + 32;
    }

    if (from === 'f' && to === 'c') {
        return (temp - 32) * 5/9;
    }

    return temp;
}

/**
 * Get wind direction name from degrees
 * @param {number} degrees - Wind direction in degrees
 * @param {string} locale - Locale code
 * @returns {string} Direction name
 */
export function getWindDirection(degrees, locale = 'en') {
    const directions = {
        en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
        ru: ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'],
        uk: ['Пн', 'ПнСх', 'Сх', 'ПдСх', 'Пд', 'ПдЗх', 'Зх', 'ПнЗх']
    };

    const index = Math.round(degrees / 45) % 8;
    return directions[locale]?.[index] || directions.en[index];
}

/**
 * Get UV index description
 * @param {number} uvIndex - UV index value
 * @param {string} locale - Locale code
 * @returns {string} Description
 */
export function getUVDescription(uvIndex, locale = 'en') {
    const descriptions = {
        en: ['Low', 'Low', 'Low', 'Moderate', 'Moderate', 'Moderate', 'High', 'High', 'Very High', 'Very High', 'Very High', 'Extreme'],
        ru: ['Низкий', 'Низкий', 'Низкий', 'Средний', 'Средний', 'Средний', 'Высокий', 'Высокий', 'Очень высокий', 'Очень высокий', 'Очень высокий', 'Экстремальный'],
        uk: ['Низький', 'Низький', 'Низький', 'Помірний', 'Помірний', 'Помірний', 'Високий', 'Високий', 'Дуже високий', 'Дуже високий', 'Дуже високий', 'Екстремальний']
    };

    const index = Math.min(Math.floor(uvIndex), descriptions.en.length - 1);
    return descriptions[locale]?.[index] || descriptions.en[index];
}
