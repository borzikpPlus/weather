// WMO Weather Code to Icon/Description mapping
// Open-Meteo uses WMO Weather interpretation codes
// https://www.noaa.gov/weather

/**
 * Get weather icon code from WMO weather code
 * @param {number} code - WMO weather code
 * @param {boolean} isDay - Is daytime (true) or night (false)
 * @returns {string} OpenWeatherMap icon code
 */
export function getWeatherIcon(code, isDay = true) {
    const dayNight = isDay ? 'd' : 'n';

    const iconMap = {
        0: `01${dayNight}`,   // Clear sky
        1: `01${dayNight}`,   // Mainly clear
        2: `02${dayNight}`,   // Partly cloudy
        3: `03${dayNight}`,   // Overcast
        45: `50${dayNight}`,  // Fog
        48: `50${dayNight}`,  // Depositing rime fog
        51: '09d',            // Drizzle: Light
        53: '09d',            // Drizzle: Moderate
        55: '09d',            // Drizzle: Dense
        56: '13d',            // Freezing Drizzle: Light
        57: '13d',            // Freezing Drizzle: Dense
        61: '10d',            // Rain: Slight
        63: '10d',            // Rain: Moderate
        65: '10d',            // Rain: Heavy
        66: '13d',            // Freezing Rain: Light
        67: '13d',            // Freezing Rain: Heavy
        71: '13d',            // Snow fall: Slight
        73: '13d',            // Snow fall: Moderate
        75: '13d',            // Snow fall: Heavy
        77: '13d',            // Snow grains
        80: '09d',            // Rain showers: Slight
        81: '09d',            // Rain showers: Moderate
        82: '09d',            // Rain showers: Violent
        85: '13d',            // Snow showers: Slight
        86: '13d',            // Snow showers: Heavy
        95: '11d',            // Thunderstorm: Slight or moderate
        96: '11d',            // Thunderstorm with slight hail
        99: '11d'             // Thunderstorm with heavy hail
    };

    return iconMap[code] || `01${dayNight}`;
}

/**
 * Get weather description from WMO weather code
 * @param {number} code - WMO weather code
 * @param {string} lang - Language code (en, ru, uk)
 * @returns {string} Weather description
 */
export function getWeatherDescription(code, lang = 'en') {
    const descriptions = {
        en: {
            0: 'Clear sky',
            1: 'Mainly clear',
            2: 'Partly cloudy',
            3: 'Overcast',
            45: 'Foggy',
            48: 'Depositing rime fog',
            51: 'Light drizzle',
            53: 'Moderate drizzle',
            55: 'Dense drizzle',
            56: 'Light freezing drizzle',
            57: 'Dense freezing drizzle',
            61: 'Slight rain',
            63: 'Moderate rain',
            65: 'Heavy rain',
            66: 'Light freezing rain',
            67: 'Heavy freezing rain',
            71: 'Slight snow fall',
            73: 'Moderate snow fall',
            75: 'Heavy snow fall',
            77: 'Snow grains',
            80: 'Slight rain showers',
            81: 'Moderate rain showers',
            82: 'Violent rain showers',
            85: 'Slight snow showers',
            86: 'Heavy snow showers',
            95: 'Thunderstorm',
            96: 'Thunderstorm with slight hail',
            99: 'Thunderstorm with heavy hail'
        },
        ru: {
            0: 'Ясно',
            1: 'Преимущественно ясно',
            2: 'Переменная облачность',
            3: 'Пасмурно',
            45: 'Туман',
            48: 'Изморозь',
            51: 'Легкая морось',
            53: 'Умеренная морось',
            55: 'Сильная морось',
            56: 'Легкий ледяной дождь',
            57: 'Сильный ледяной дождь',
            61: 'Небольшой дождь',
            63: 'Умеренный дождь',
            65: 'Сильный дождь',
            66: 'Легкий ледяной дождь',
            67: 'Сильный ледяной дождь',
            71: 'Небольшой снег',
            73: 'Умеренный снег',
            75: 'Сильный снег',
            77: 'Снежная крупа',
            80: 'Небольшой ливень',
            81: 'Умеренный ливень',
            82: 'Сильный ливень',
            85: 'Небольшой снегопад',
            86: 'Сильный снегопад',
            95: 'Гроза',
            96: 'Гроза с небольшим градом',
            99: 'Гроза с сильным градом'
        },
        uk: {
            0: 'Ясно',
            1: 'Переважно ясно',
            2: 'Змінна хмарність',
            3: 'Похмуро',
            45: 'Туман',
            48: 'Ожеледь',
            51: 'Легка мряка',
            53: 'Помірна мряка',
            55: 'Сильна мряка',
            56: 'Легкий крижаний дощ',
            57: 'Сильний крижаний дощ',
            61: 'Невеликий дощ',
            63: 'Помірний дощ',
            65: 'Сильний дощ',
            66: 'Легкий крижаний дощ',
            67: 'Сильний крижаний дощ',
            71: 'Невеликий сніг',
            73: 'Помірний сніг',
            75: 'Сильний сніг',
            77: 'Снігова крупа',
            80: 'Невеликий злива',
            81: 'Помірний злива',
            82: 'Сильний злива',
            85: 'Невеликий снігопад',
            86: 'Сильний снігопад',
            95: 'Гроза',
            96: 'Гроза з невеликим градом',
            99: 'Гроза з сильним градом'
        }
    };

    return descriptions[lang]?.[code] || descriptions.en[code] || 'Unknown';
}

/**
 * Check if it's daytime based on current time and sunrise/sunset
 * @param {Date|number} currentTime - Current time (Date object) or hour (number)
 * @param {Date} sunrise - Sunrise time (optional)
 * @param {Date} sunset - Sunset time (optional)
 * @returns {boolean} Is daytime
 */
export function isDaytime(currentTime, sunrise, sunset) {
    // If currentTime is a number (hour), use simple heuristic
    if (typeof currentTime === 'number') {
        return currentTime >= 6 && currentTime <= 20;
    }

    // If full Date objects provided
    if (sunrise && sunset) {
        const current = currentTime.getTime();
        const sunriseTime = sunrise.getTime();
        const sunsetTime = sunset.getTime();
        return current >= sunriseTime && current <= sunsetTime;
    }

    // Default: check hour from Date object
    const hour = currentTime.getHours();
    return hour >= 6 && hour <= 20;
}
