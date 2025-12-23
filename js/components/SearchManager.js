// Search Manager Component - City search and geolocation
// Open-Meteo Geocoding API integration

import config from '../config.js';
import { debounce } from '../utils/helpers.js';

class SearchManager {
    constructor(weatherDisplay, languageManager) {
        this.weatherDisplay = weatherDisplay;
        this.languageManager = languageManager;
        this.geocodingUrl = config.api.openMeteo.geocodingUrl;

        // DOM elements
        this.searchInput = document.querySelector('.search-input');
        this.searchBtn = document.querySelector('.search-btn');
        this.geolocationBtn = document.querySelector('.geolocation-btn');
        this.autocompleteList = document.querySelector('.autocomplete-list');

        // Search state
        this.currentResults = [];
        this.selectedIndex = -1;

        // Initialize
        this.init();
    }

    /**
     * Initialize search manager
     */
    init() {
        if (!this.searchInput || !this.searchBtn || !this.geolocationBtn) {
            console.error('Search elements not found');
            return;
        }

        this.setupEventListeners();
        console.log('🔍 SearchManager initialized');
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Search button click
        this.searchBtn.addEventListener('click', () => this.handleSearch());

        // Enter key in search input
        this.searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (this.selectedIndex >= 0 && this.currentResults[this.selectedIndex]) {
                    this.selectCity(this.currentResults[this.selectedIndex]);
                } else {
                    this.handleSearch();
                }
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.navigateAutocomplete(1);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.navigateAutocomplete(-1);
            } else if (e.key === 'Escape') {
                this.hideAutocomplete();
            }
        });

        // Search input - debounced autocomplete
        const debouncedAutocomplete = debounce((query) => {
            if (query.length >= 2) {
                this.searchCities(query);
            } else {
                this.hideAutocomplete();
            }
        }, 300);

        this.searchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim();
            debouncedAutocomplete(query);
        });

        // Geolocation button
        this.geolocationBtn.addEventListener('click', () => this.handleGeolocation());

        // Close autocomplete when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-container')) {
                this.hideAutocomplete();
            }
        });
    }

    /**
     * Handle search button click
     */
    async handleSearch() {
        const query = this.searchInput.value.trim();

        if (!query) {
            return;
        }

        try {
            this.setSearchLoading(true);
            const results = await this.searchCities(query, 1);

            if (results && results.length > 0) {
                const city = results[0];
                await this.selectCity(city);
            } else {
                this.showError(this.languageManager.getTranslation('errors.city_not_found'));
            }
        } catch (error) {
            console.error('Search error:', error);
            this.showError(this.languageManager.getTranslation('errors.search_error'));
        } finally {
            this.setSearchLoading(false);
        }
    }

    /**
     * Search cities using Open-Meteo Geocoding API
     * @param {string} query - Search query
     * @param {number} limit - Max results (default 5)
     * @returns {Promise<array>} Array of city results
     */
    async searchCities(query, limit = 5) {
        try {
            const lang = this.languageManager.getCurrentLanguage();
            const params = new URLSearchParams({
                name: query,
                count: limit,
                language: lang,
                format: 'json'
            });

            const url = `${this.geocodingUrl}?${params}`;
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`API_ERROR: ${response.status}`);
            }

            const data = await response.json();

            if (!data.results || data.results.length === 0) {
                this.hideAutocomplete();
                return [];
            }

            // Transform results
            const cities = data.results.map(result => ({
                name: result.name,
                country: result.country,
                countryCode: result.country_code,
                lat: result.latitude,
                lon: result.longitude,
                admin1: result.admin1, // State/Region
                population: result.population,
                timezone: result.timezone
            }));

            // Show autocomplete for search input
            if (limit > 1) {
                this.currentResults = cities;
                this.showAutocomplete(cities);
            }

            return cities;

        } catch (error) {
            console.error('Error searching cities:', error);
            throw error;
        }
    }

    /**
     * Show autocomplete dropdown
     * @param {array} cities - Array of city results
     */
    showAutocomplete(cities) {
        if (!this.autocompleteList || cities.length === 0) {
            return;
        }

        const html = cities.map((city, index) => {
            const displayName = this.formatCityName(city);
            return `
                <div class="autocomplete-item" data-index="${index}">
                    <div class="city-name">${city.name}</div>
                    <div class="city-details">${displayName}</div>
                </div>
            `;
        }).join('');

        this.autocompleteList.innerHTML = html;
        this.autocompleteList.classList.add('show');
        this.selectedIndex = -1;

        // Add click handlers
        this.autocompleteList.querySelectorAll('.autocomplete-item').forEach((item) => {
            item.addEventListener('click', () => {
                const index = parseInt(item.dataset.index);
                this.selectCity(cities[index]);
            });
        });
    }

    /**
     * Hide autocomplete dropdown
     */
    hideAutocomplete() {
        if (this.autocompleteList) {
            this.autocompleteList.classList.remove('show');
            this.autocompleteList.innerHTML = '';
            this.currentResults = [];
            this.selectedIndex = -1;
        }
    }

    /**
     * Navigate autocomplete with keyboard
     * @param {number} direction - 1 for down, -1 for up
     */
    navigateAutocomplete(direction) {
        const items = this.autocompleteList.querySelectorAll('.autocomplete-item');
        if (items.length === 0) return;

        // Remove current selection
        if (this.selectedIndex >= 0) {
            items[this.selectedIndex]?.classList.remove('selected');
        }

        // Update index
        this.selectedIndex += direction;

        // Wrap around
        if (this.selectedIndex < 0) {
            this.selectedIndex = items.length - 1;
        } else if (this.selectedIndex >= items.length) {
            this.selectedIndex = 0;
        }

        // Add new selection
        items[this.selectedIndex].classList.add('selected');
        items[this.selectedIndex].scrollIntoView({ block: 'nearest' });

        // Update input
        const city = this.currentResults[this.selectedIndex];
        if (city) {
            this.searchInput.value = city.name;
        }
    }

    /**
     * Select a city and display weather
     * @param {object} city - City object
     */
    async selectCity(city) {
        this.hideAutocomplete();
        this.searchInput.value = city.name;

        try {
            await this.weatherDisplay.displayWeather(
                city.lat,
                city.lon,
                city.name,
                city.countryCode
            );

            // Dispatch custom event
            document.dispatchEvent(new CustomEvent('citySelected', {
                detail: { city }
            }));

            console.log(`✅ Weather loaded for ${city.name}, ${city.country}`);
        } catch (error) {
            console.error('Error loading weather:', error);
            this.showError(this.languageManager.getTranslation('errors.loading_error'));
        }
    }

    /**
     * Handle geolocation button click
     */
    async handleGeolocation() {
        if (!navigator.geolocation) {
            this.showError(this.languageManager.getTranslation('errors.geolocation_not_supported'));
            return;
        }

        try {
            this.setGeolocationLoading(true);

            const position = await this.getCurrentPosition();
            const { latitude, longitude } = position.coords;

            // Reverse geocode to get city name and load weather
            await this.reverseGeocode(latitude, longitude);

            console.log(`✅ Weather loaded for your location: ${latitude}, ${longitude}`);

        } catch (error) {
            console.error('Geolocation error:', error);

            let errorKey = 'errors.geolocation_error';
            if (error.code === 1) {
                errorKey = 'errors.geolocation_permission_denied';
            } else if (error.code === 2) {
                errorKey = 'errors.geolocation_unavailable';
            } else if (error.code === 3) {
                errorKey = 'errors.geolocation_timeout';
            }

            this.showError(this.languageManager.getTranslation(errorKey));
        } finally {
            this.setGeolocationLoading(false);
        }
    }

    /**
     * Get user's current position using Geolocation API
     * @returns {Promise<Position>} User's position
     */
    getCurrentPosition() {
        return new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(
                resolve,
                reject,
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 300000 // 5 minutes
                }
            );
        });
    }

    /**
     * Reverse geocode coordinates to get city name
     * Uses OpenStreetMap Nominatim API for reverse geocoding
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {Promise<object|null>} City info or null
     */
    async reverseGeocode(lat, lon) {
        try {
            // Use Nominatim reverse geocoding API
            const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=${this.languageManager.getCurrentLanguage()}`;

            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'SkyWeather/1.0' // Required by Nominatim
                }
            });

            if (!response.ok) {
                throw new Error('Reverse geocoding failed');
            }

            const data = await response.json();

            if (data && data.address) {
                const city = data.address.city ||
                             data.address.town ||
                             data.address.village ||
                             data.address.county ||
                             'Unknown';
                const country = data.address.country_code?.toUpperCase() || '';

                this.searchInput.value = city;

                // Update weather display with city name
                await this.weatherDisplay.displayWeather(lat, lon, city, country);

                return { city, country };
            }

            // Fallback to coordinates
            this.searchInput.value = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
            return null;

        } catch (error) {
            console.error('Reverse geocoding error:', error);
            this.searchInput.value = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
            return null;
        }
    }

    /**
     * Format city name for display
     * @param {object} city - City object
     * @returns {string} Formatted name
     */
    formatCityName(city) {
        let parts = [];

        if (city.admin1) {
            parts.push(city.admin1);
        }
        parts.push(city.country);

        return parts.join(', ');
    }

    /**
     * Set search loading state
     * @param {boolean} loading - Loading state
     */
    setSearchLoading(loading) {
        if (loading) {
            this.searchBtn.classList.add('loading');
            this.searchBtn.disabled = true;
        } else {
            this.searchBtn.classList.remove('loading');
            this.searchBtn.disabled = false;
        }
    }

    /**
     * Set geolocation loading state
     * @param {boolean} loading - Loading state
     */
    setGeolocationLoading(loading) {
        if (loading) {
            this.geolocationBtn.classList.add('loading');
            this.geolocationBtn.disabled = true;
        } else {
            this.geolocationBtn.classList.remove('loading');
            this.geolocationBtn.disabled = false;
        }
    }

    /**
     * Show error notification
     * @param {string} message - Error message
     */
    showError(message) {
        const notification = document.createElement('div');
        notification.className = 'notification notification-error show';
        notification.innerHTML = `
            <strong>❌ Error</strong><br>
            ${message}
        `;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 5000);
    }
}

export default SearchManager;
