// Favorites Manager Component - Manage favorite cities
// Save/load from localStorage, display favorites list

import storage from '../utils/storage.js';
import { getWeatherIcon } from '../utils/weatherCodes.js';

class FavoritesManager {
    constructor(weatherDisplay, languageManager) {
        this.weatherDisplay = weatherDisplay;
        this.languageManager = languageManager;

        // Constants
        this.MAX_FAVORITES = 10;
        this.STORAGE_KEY = 'favoriteCities';

        // State
        this.favorites = [];
        this.currentCity = null;

        // DOM elements
        this.favoritesList = document.getElementById('favorites-list');
        this.addFavoriteBtn = null; // Will be created dynamically

        // Initialize
        this.init();
    }

    /**
     * Initialize favorites manager
     */
    init() {
        if (!this.favoritesList) {
            console.error('Favorites list element not found');
            return;
        }

        // Load favorites from storage
        this.loadFavorites();

        // Render initial state
        this.render();

        // Listen to city changes
        this.setupEventListeners();

        console.log('⭐ FavoritesManager initialized');
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Listen for weather updates to update current city
        document.addEventListener('weatherUpdated', (e) => {
            const { city, lat, lon } = e.detail;
            this.currentCity = { name: city, lat, lon };
            this.updateAddButton();
        });

        // Listen for language changes
        document.addEventListener('languageChanged', () => {
            this.render();
        });
    }

    /**
     * Load favorites from localStorage
     */
    loadFavorites() {
        this.favorites = storage.get(this.STORAGE_KEY, []);
        console.log(`📍 Loaded ${this.favorites.length} favorite cities`);
    }

    /**
     * Save favorites to localStorage
     */
    saveFavorites() {
        const success = storage.set(this.STORAGE_KEY, this.favorites);
        if (success) {
            console.log(`💾 Saved ${this.favorites.length} favorite cities`);
        }
        return success;
    }

    /**
     * Add city to favorites
     * @param {Object} city - City object {name, country, lat, lon}
     * @returns {boolean} Success status
     */
    addFavorite(city) {
        // Validate city object
        if (!city || !city.name || city.lat === undefined || city.lon === undefined) {
            console.error('Invalid city object', city);
            return false;
        }

        // Check if already exists
        if (this.isFavorite(city.lat, city.lon)) {
            this.showNotification(
                this.languageManager.t('favorites.already_exists'),
                'warning'
            );
            return false;
        }

        // Check max limit
        if (this.favorites.length >= this.MAX_FAVORITES) {
            this.showNotification(
                this.languageManager.t('favorites.max_reached'),
                'warning'
            );
            return false;
        }

        // Add to favorites
        const favoriteCity = {
            name: city.name,
            country: city.country || '',
            lat: city.lat,
            lon: city.lon,
            addedAt: Date.now()
        };

        this.favorites.unshift(favoriteCity); // Add to beginning
        this.saveFavorites();
        this.render();

        this.showNotification(
            this.languageManager.t('favorites.added'),
            'success'
        );

        // Dispatch event
        document.dispatchEvent(new CustomEvent('favoriteAdded', {
            detail: { city: favoriteCity }
        }));

        return true;
    }

    /**
     * Remove city from favorites
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {boolean} Success status
     */
    removeFavorite(lat, lon) {
        const initialLength = this.favorites.length;

        this.favorites = this.favorites.filter(fav =>
            Math.abs(fav.lat - lat) > 0.01 || Math.abs(fav.lon - lon) > 0.01
        );

        if (this.favorites.length < initialLength) {
            this.saveFavorites();
            this.render();

            this.showNotification(
                this.languageManager.t('favorites.removed'),
                'success'
            );

            // Dispatch event
            document.dispatchEvent(new CustomEvent('favoriteRemoved', {
                detail: { lat, lon }
            }));

            return true;
        }

        return false;
    }

    /**
     * Check if city is in favorites
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {boolean} Is favorite
     */
    isFavorite(lat, lon) {
        return this.favorites.some(fav =>
            Math.abs(fav.lat - lat) < 0.01 && Math.abs(fav.lon - lon) < 0.01
        );
    }

    /**
     * Get all favorites
     * @returns {Array} Array of favorite cities
     */
    getFavorites() {
        return [...this.favorites];
    }

    /**
     * Clear all favorites
     */
    clearAll() {
        this.favorites = [];
        this.saveFavorites();
        this.render();

        console.log('🗑️ All favorites cleared');
    }

    /**
     * Render favorites list
     */
    render() {
        if (!this.favoritesList) return;

        // Clear current content
        this.favoritesList.innerHTML = '';

        // Check if empty
        if (this.favorites.length === 0) {
            this.renderEmptyState();
            return;
        }

        // Render each favorite
        this.favorites.forEach(city => {
            const card = this.createFavoriteCard(city);
            this.favoritesList.appendChild(card);
        });
    }

    /**
     * Render empty state
     */
    renderEmptyState() {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'empty-favorites fade-in';
        emptyDiv.innerHTML = `
            <p>${this.languageManager.t('favorites.empty')}</p>
        `;
        this.favoritesList.appendChild(emptyDiv);
    }

    /**
     * Create favorite card element
     * @param {Object} city - City object
     * @returns {HTMLElement} Card element
     */
    createFavoriteCard(city) {
        const card = document.createElement('div');
        card.className = 'favorite-card fade-in';
        card.dataset.lat = city.lat;
        card.dataset.lon = city.lon;

        card.innerHTML = `
            <div class="favorite-info">
                <div class="favorite-city">${city.name}</div>
                <div class="favorite-country">${city.country}</div>
            </div>
            <button
                class="remove-favorite-btn"
                aria-label="${this.languageManager.t('favorites.remove')}"
                title="${this.languageManager.t('favorites.remove')}"
            >×</button>
        `;

        // Click on card - show weather
        card.addEventListener('click', (e) => {
            if (!e.target.classList.contains('remove-favorite-btn')) {
                this.selectFavorite(city);
            }
        });

        // Click on remove button
        const removeBtn = card.querySelector('.remove-favorite-btn');
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeFavorite(city.lat, city.lon);
        });

        return card;
    }

    /**
     * Select favorite and show weather
     * @param {Object} city - City object
     */
    async selectFavorite(city) {
        console.log(`🏙️ Selected favorite: ${city.name}`);

        // Close mobile sidebar
        const sidebar = document.querySelector('.favorites-sidebar');
        if (sidebar) {
            sidebar.classList.remove('open');
        }

        // Display weather
        if (this.weatherDisplay) {
            await this.weatherDisplay.displayWeather(city.lat, city.lon, city.name);
        }

        // Dispatch event
        document.dispatchEvent(new CustomEvent('favoriteSelected', {
            detail: { city }
        }));
    }

    /**
     * Create "Add to Favorites" button in current weather
     * @param {Object} city - Current city {name, country, lat, lon}
     * @returns {HTMLElement} Button element
     */
    createAddButton(city) {
        const isFav = this.isFavorite(city.lat, city.lon);

        const button = document.createElement('button');
        button.className = `add-favorite-btn ${isFav ? 'is-favorite' : ''}`;
        button.setAttribute('aria-label',
            isFav ? this.languageManager.t('favorites.remove') : this.languageManager.t('favorites.add')
        );
        button.setAttribute('title',
            isFav ? this.languageManager.t('favorites.remove') : this.languageManager.t('favorites.add')
        );

        button.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"/>
            </svg>
        `;

        button.addEventListener('click', () => {
            if (isFav) {
                this.removeFavorite(city.lat, city.lon);
            } else {
                this.addFavorite(city);
            }

            // Update button state
            const updatedButton = this.createAddButton(city);
            button.replaceWith(updatedButton);
            this.addFavoriteBtn = updatedButton;
        });

        this.addFavoriteBtn = button;
        return button;
    }

    /**
     * Update add button state if current city changes
     */
    updateAddButton() {
        if (this.addFavoriteBtn && this.currentCity) {
            const updatedButton = this.createAddButton(this.currentCity);
            this.addFavoriteBtn.replaceWith(updatedButton);
        }
    }

    /**
     * Show notification
     * @param {string} message - Notification message
     * @param {string} type - Notification type (success, warning, error)
     */
    showNotification(message, type = 'success') {
        // Remove existing notification
        const existing = document.querySelector('.notification');
        if (existing) {
            existing.remove();
        }

        // Create notification
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;

        document.body.appendChild(notification);

        // Show with animation
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);

        // Hide after 3 seconds
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 3000);
    }

    /**
     * Export favorites as JSON
     * @returns {string} JSON string
     */
    exportFavorites() {
        return JSON.stringify(this.favorites, null, 2);
    }

    /**
     * Import favorites from JSON
     * @param {string} jsonString - JSON string
     * @returns {boolean} Success status
     */
    importFavorites(jsonString) {
        try {
            const imported = JSON.parse(jsonString);

            if (!Array.isArray(imported)) {
                throw new Error('Invalid format: not an array');
            }

            // Validate each city
            const validCities = imported.filter(city =>
                city.name && city.lat !== undefined && city.lon !== undefined
            );

            this.favorites = validCities.slice(0, this.MAX_FAVORITES);
            this.saveFavorites();
            this.render();

            console.log(`📥 Imported ${this.favorites.length} favorite cities`);
            return true;
        } catch (error) {
            console.error('Error importing favorites:', error);
            return false;
        }
    }
}

export default FavoritesManager;
