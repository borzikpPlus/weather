// Application Configuration

const config = {
    // Open-Meteo API (Free, no API key required!)
    api: {
        openMeteo: {
            weatherUrl: 'https://api.open-meteo.com/v1/forecast',
            geocodingUrl: 'https://geocoding-api.open-meteo.com/v1/search',
            // No API key needed! 🎉
            // Free tier: 10,000 requests/day for non-commercial use
        }
    },

    // Weather parameters
    weather: {
        // Current weather variables
        current: [
            'temperature_2m',
            'relative_humidity_2m',
            'apparent_temperature',
            'precipitation',
            'weather_code',
            'wind_speed_10m',
            'wind_direction_10m'
        ],
        // Daily forecast variables
        daily: [
            'weather_code',
            'temperature_2m_max',
            'temperature_2m_min',
            'precipitation_probability_max',
            'wind_speed_10m_max'
        ],
        // Hourly forecast variables (for future use)
        hourly: [
            'temperature_2m',
            'weather_code',
            'precipitation_probability'
        ]
    },

    // Cache settings
    cache: {
        ttl: 600000, // 10 minutes in milliseconds
        maxEntries: 50 // Maximum cache entries
    },

    // Favorites settings
    favorites: {
        maxCities: 10 // Maximum favorite cities
    },

    // Default location (Kyiv)
    defaultCity: {
        name: 'Kyiv',
        lat: 50.4501,
        lon: 30.5234
    },

    // Use mock data (for development/fallback)
    useMockData: false // Open-Meteo doesn't need API key, so false by default
};

export default config;
