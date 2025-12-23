// Weather API Service - Open-Meteo integration
// https://open-meteo.com/

import config from '../config.js';
import storage from '../utils/storage.js';
import { getWeatherIcon, getWeatherDescription, isDaytime } from '../utils/weatherCodes.js';

class WeatherAPI {
    constructor() {
        this.weatherUrl = config.api.openMeteo.weatherUrl;
        this.cache = new Map();
    }

    /**
     * Check if API is configured (Open-Meteo doesn't need API key!)
     * @returns {boolean}
     */
    isConfigured() {
        return true; // Always true for Open-Meteo!
    }

    /**
     * Get current weather and forecast by coordinates
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {string} lang - Language code
     * @returns {Promise<object>} Weather data with current and forecast
     */
    async getWeather(lat, lon, lang = 'en') {
        const cacheKey = `weather_${lat}_${lon}_${lang}`;

        // Check cache first
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey);
            if (Date.now() - cached.timestamp < config.cache.ttl) {
                console.log('📦 Using cached weather data');
                return cached.data;
            }
        }

        try {
            // Build URL with parameters
            const params = new URLSearchParams({
                latitude: lat,
                longitude: lon,
                current: config.weather.current.join(','),
                daily: config.weather.daily.join(',') + ',sunrise,sunset,uv_index_max',
                hourly: 'temperature_2m,apparent_temperature,weathercode,precipitation_probability,precipitation,windspeed_10m,winddirection_10m,relativehumidity_2m',
                timezone: 'auto',
                forecast_days: 7 // 7 days forecast
            });

            const url = `${this.weatherUrl}?${params}`;
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`API_ERROR: ${response.status}`);
            }

            const data = await response.json();
            const transformed = this.transformWeatherData(data, lang);

            // Cache the result
            this.cache.set(cacheKey, {
                data: transformed,
                timestamp: Date.now()
            });

            console.log('🌤️ Weather fetched from Open-Meteo API');
            return transformed;

        } catch (error) {
            console.error('Error fetching weather:', error);
            throw error;
        }
    }

    /**
     * Get current weather by coordinates (for compatibility)
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {string} lang - Language code
     * @returns {Promise<object>} Current weather data
     */
    async getCurrentWeather(lat, lon, lang = 'en') {
        const weather = await this.getWeather(lat, lon, lang);
        return weather.current;
    }

    /**
     * Get forecast by coordinates (for compatibility)
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {string} lang - Language code
     * @returns {Promise<array>} Forecast data
     */
    async getForecast(lat, lon, lang = 'en') {
        const weather = await this.getWeather(lat, lon, lang);
        return weather.forecast;
    }

    /**
     * Transform Open-Meteo data to app format
     * @param {object} data - Raw API data
     * @param {string} lang - Language code
     * @returns {object} Transformed data
     */
    transformWeatherData(data, lang = 'en') {
        const current = data.current;
        const daily = data.daily;

        // Determine if it's daytime
        // Open-Meteo doesn't provide sunrise/sunset in all responses
        // Use simple heuristic: 6:00-20:00 is day
        const currentHour = new Date().getHours();
        const isDay = currentHour >= 6 && currentHour <= 20;

        // Transform current weather
        const currentWeather = {
            temp: Math.round(current.temperature_2m),
            feelsLike: Math.round(current.apparent_temperature),
            humidity: current.relative_humidity_2m,
            windSpeed: Math.round(current.wind_speed_10m * 10) / 10, // Round to 1 decimal
            windDeg: current.wind_direction_10m,
            precipitation: current.precipitation || 0,
            weatherCode: current.weather_code,
            icon: getWeatherIcon(current.weather_code, isDay),
            description: getWeatherDescription(current.weather_code, lang),
            date: new Date(),
            lat: data.latitude,
            lon: data.longitude,
            // Data from daily forecast
            sunrise: daily.sunrise && daily.sunrise[0] ? new Date(daily.sunrise[0]) : null,
            sunset: daily.sunset && daily.sunset[0] ? new Date(daily.sunset[0]) : null,
            uvIndexMax: daily.uv_index_max ? daily.uv_index_max[0] : 0,
            timezone: data.timezone || 'UTC',
            // Placeholder values (not provided by Open-Meteo in basic plan)
            pressure: 1013,
            visibility: 10,
            city: '', // Will be filled by reverse geocoding
            country: ''
        };

        // Transform daily forecast
        const forecast = [];
        for (let i = 0; i < daily.time.length; i++) {
            forecast.push({
                date: new Date(daily.time[i]),
                tempMax: Math.round(daily.temperature_2m_max[i]),
                tempMin: Math.round(daily.temperature_2m_min[i]),
                weatherCode: daily.weather_code[i],
                icon: getWeatherIcon(daily.weather_code[i], true), // Use day icon for forecasts
                description: getWeatherDescription(daily.weather_code[i], lang),
                precipitation: daily.precipitation_probability_max[i] || 0,
                windSpeed: Math.round(daily.wind_speed_10m_max[i] * 10) / 10
            });
        }

        // Transform hourly forecast (next 24 hours)
        const hourly = [];
        if (data.hourly && data.hourly.time) {
            const now = Date.now();

            for (let i = 0; i < data.hourly.time.length; i++) {
                const hourTime = new Date(data.hourly.time[i]);

                // Only include future hours
                if (hourTime.getTime() < now) continue;

                hourly.push({
                    time: hourTime,
                    temp: Math.round(data.hourly.temperature_2m[i]),
                    feelsLike: Math.round(data.hourly.apparent_temperature[i]),
                    weatherCode: data.hourly.weathercode[i],
                    icon: getWeatherIcon(
                        data.hourly.weathercode[i],
                        isDaytime(hourTime.getHours())
                    ),
                    precipitationProb: data.hourly.precipitation_probability[i] || 0,
                    precipitation: data.hourly.precipitation[i] || 0,
                    windSpeed: Math.round(data.hourly.windspeed_10m[i] * 10) / 10,
                    windDirection: data.hourly.winddirection_10m[i] || 0,
                    humidity: data.hourly.relativehumidity_2m[i] || 0,
                    isCurrent: hourly.length === 0
                });

                if (hourly.length >= 24) break;
            }
        }

        return {
            current: currentWeather,
            hourly: hourly,
            forecast: forecast
        };
    }

    /**
     * Clear cache
     */
    clearCache() {
        this.cache.clear();
        console.log('🗑️ Weather cache cleared');
    }

    /**
     * Get cache size
     * @returns {number} Number of cached entries
     */
    getCacheSize() {
        return this.cache.size;
    }

    /**
     * Save cache to localStorage (for persistence)
     */
    saveCacheToStorage() {
        const cacheObj = {};
        this.cache.forEach((value, key) => {
            cacheObj[key] = value;
        });
        storage.set('weatherCache', cacheObj);
    }

    /**
     * Load cache from localStorage
     */
    loadCacheFromStorage() {
        const cacheObj = storage.get('weatherCache', {});
        Object.entries(cacheObj).forEach(([key, value]) => {
            // Only restore if not expired
            if (Date.now() - value.timestamp < config.cache.ttl) {
                this.cache.set(key, value);
            }
        });
        console.log(`📦 Loaded ${this.cache.size} cached entries from storage`);
    }
}

export default new WeatherAPI();
