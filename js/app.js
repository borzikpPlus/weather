// SkyWeather App - Main Entry Point
// Слой 1: Моковые данные
// Слой 2: Темы и анимации
// Слой 3: Мультиязычность
// Слой 4: API интеграция
// Слой 5: Поиск городов и геолокация
// Слой 6: Избранные города
// Слой 7: Интерактивная карта

import ThemeManager from './components/ThemeManager.js';
import LanguageManager from './components/LanguageManager.js';
import WeatherDisplay from './components/WeatherDisplay.js';
import SearchManager from './components/SearchManager.js';
import FavoritesManager from './components/FavoritesManager.js';
import MapManager from './components/MapManager.js';
import weatherAPI from './services/weatherAPI.js';
import storage from './utils/storage.js';
import config from './config.js';

// Global instances
let themeManager;
let languageManager;
let weatherDisplay;
let searchManager;
let favoritesManager;
let mapManager;

/**
 * Initialize the application
 */
async function initializeApp() {
    console.log('🌤️ SkyWeather App initializing...');

    try {
        // Initialize Theme Manager (Слой 2)
        themeManager = new ThemeManager();

        // Initialize Language Manager (Слой 3)
        languageManager = new LanguageManager();
        await languageManager.init();

        // Initialize Favorites Manager (Слой 6)
        favoritesManager = new FavoritesManager(null, languageManager);

        // Initialize Weather Display (Слой 4)
        weatherDisplay = new WeatherDisplay(languageManager, favoritesManager);

        // Connect FavoritesManager with WeatherDisplay
        favoritesManager.weatherDisplay = weatherDisplay;

        // Initialize Search Manager (Слой 5)
        searchManager = new SearchManager(weatherDisplay, languageManager);

        // Initialize Map Manager (Слой 7)
        mapManager = new MapManager(weatherDisplay, favoritesManager, languageManager);

        // Load cache from storage
        weatherAPI.loadCacheFromStorage();

        // Try to auto-detect user location on first load
        await loadInitialWeather();

        // Setup mobile favorites
        setupMobileFavorites();

        // Setup event listeners
        setupEventListeners();

        // Save cache periodically
        setInterval(() => {
            weatherAPI.saveCacheToStorage();
        }, 60000); // Every minute

        console.log('✅ SkyWeather App initialized successfully!');

        // Show status in console
        logAppStatus();

    } catch (error) {
        console.error('❌ Error initializing app:', error);
        showInitializationError();
    }
}

/**
 * Load initial weather - try geolocation first, fallback to default
 */
async function loadInitialWeather() {
    // Check if user has already set a preference
    const autoGeoEnabled = storage.get('autoGeolocation', true);

    if (autoGeoEnabled && navigator.geolocation) {
        console.log('🌍 Attempting auto-geolocation...');

        try {
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    timeout: 5000,
                    maximumAge: 300000, // 5 minutes cache
                    enableHighAccuracy: false
                });
            });

            const { latitude, longitude } = position.coords;
            console.log(`✅ Geolocation success: ${latitude}, ${longitude}`);

            // Get city name from coordinates
            const cityInfo = await searchManager.reverseGeocode(latitude, longitude);

            // Display weather for detected location
            await weatherDisplay.displayWeather(
                latitude,
                longitude,
                cityInfo?.name || 'Current Location',
                cityInfo?.country || ''
            );

            // Update map
            if (mapManager && mapManager.isInitialized) {
                mapManager.updateCurrentMarker(latitude, longitude);
                mapManager.updateFavoriteMarkers();
            }

            // Save preference
            storage.set('autoGeolocation', true);

            return;
        } catch (error) {
            console.warn('⚠️ Auto-geolocation failed:', error.message);
            // Don't ask again if user denied
            if (error.code === 1) {
                storage.set('autoGeolocation', false);
            }
        }
    }

    // Fallback to default location
    console.log('📍 Loading default location');
    const { lat, lon } = config.defaultCity;
    await weatherDisplay.displayWeather(lat, lon);

    // Update map with default location
    if (mapManager && mapManager.isInitialized) {
        mapManager.updateCurrentMarker(lat, lon);
        mapManager.updateFavoriteMarkers();
    }
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    // Theme changes
    document.addEventListener('themeChanged', (e) => {
        console.log(`🎨 Theme changed: ${e.detail.theme} (${e.detail.actualTheme})`);
    });

    // Language changes
    document.addEventListener('languageChanged', async (e) => {
        console.log(`🌍 Language changed: ${e.detail.language}`);
        // Refresh weather display with new language
        await weatherDisplay.refresh();
    });

    // City selected (from search)
    document.addEventListener('citySelected', (e) => {
        console.log(`🏙️ City selected: ${e.detail.city.name}, ${e.detail.city.country}`);
    });

    // Window unload - save cache
    window.addEventListener('beforeunload', () => {
        weatherAPI.saveCacheToStorage();
    });
}

/**
 * Setup mobile favorites toggle
 */
function setupMobileFavorites() {
    const openFavoritesBtn = document.querySelector('.open-favorites-btn');
    const closeFavoritesBtn = document.querySelector('.close-favorites-btn');
    const favoritesSidebar = document.querySelector('.favorites-sidebar');

    if (!openFavoritesBtn || !closeFavoritesBtn || !favoritesSidebar) {
        return;
    }

    openFavoritesBtn.addEventListener('click', () => {
        favoritesSidebar.classList.add('open');
    });

    closeFavoritesBtn.addEventListener('click', () => {
        favoritesSidebar.classList.remove('open');
    });

    // Close favorites when clicking outside (mobile)
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 1024) {
            if (!e.target.closest('.favorites-sidebar') &&
                !e.target.closest('.open-favorites-btn')) {
                favoritesSidebar.classList.remove('open');
            }
        }
    });
}

/**
 * Show initialization error
 */
function showInitializationError() {
    const container = document.getElementById('current-weather');
    if (container) {
        container.innerHTML = `
            <div class="error-message fade-in">
                <h3>❌ Error</h3>
                <p>Failed to initialize the application.</p>
                <p>Please refresh the page and try again.</p>
                <button onclick="window.location.reload()">Refresh</button>
            </div>
        `;
    }
}

/**
 * Log app status to console
 */
function logAppStatus() {
    console.log('\n📊 SkyWeather Status:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`🎨 Theme: ${themeManager.currentTheme} (${themeManager.getActiveTheme()})`);
    console.log(`🌍 Language: ${languageManager.getCurrentLanguage()}`);
    console.log(`🌤️ Data source: ${weatherDisplay.isUsingMockData() ? 'Mock Data' : 'OpenWeatherMap API'}`);
    console.log(`📦 Cache entries: ${weatherAPI.getCacheSize()}`);

    if (!weatherAPI.isConfigured()) {
        console.log('\n⚠️  API Key not configured!');
        console.log('Add your API key to js/config.js to use real weather data.');
        console.log('Get free API key: https://openweathermap.org/api');
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

// Initialize app on DOM load
document.addEventListener('DOMContentLoaded', initializeApp);

// Export for debugging and console access
window.app = {
    themeManager,
    languageManager,
    weatherDisplay,
    searchManager,
    favoritesManager,
    mapManager,
    weatherAPI,
    config,

    // Utility functions
    refresh: () => weatherDisplay?.refresh(),
    clearCache: () => weatherAPI.clearCache(),
    status: () => logAppStatus(),
    search: (query) => searchManager?.searchCities(query),

    // Favorites functions
    addFavorite: (name, country, lat, lon) => favoritesManager?.addFavorite({ name, country, lat, lon }),
    removeFavorite: (lat, lon) => favoritesManager?.removeFavorite(lat, lon),
    getFavorites: () => favoritesManager?.getFavorites(),
    clearFavorites: () => favoritesManager?.clearAll(),

    // Map functions
    flyTo: (lat, lon, zoom) => mapManager?.flyTo(lat, lon, zoom),
    centerOnCurrent: () => mapManager?.centerOnCurrent(),
    fitAllMarkers: () => mapManager?.fitAllMarkers(),

    // Switch to API mode (after adding API key)
    enableAPI: () => {
        config.useMockData = false;
        weatherDisplay?.refresh();
        console.log('✅ API mode enabled. Refresh to use real data.');
    }
};

console.log('💡 Tip: Access app functions via window.app in console');
console.log('   Example: app.status(), app.refresh(), app.flyTo(50, 30, 12)');
