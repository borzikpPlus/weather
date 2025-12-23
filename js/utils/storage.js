// Storage Utility - localStorage wrapper with error handling

const storage = {
    /**
     * Get item from localStorage
     * @param {string} key - Storage key
     * @param {*} defaultValue - Default value if key doesn't exist
     * @returns {*} Parsed value or default value
     */
    get(key, defaultValue = null) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : defaultValue;
        } catch (error) {
            console.error(`Error reading from localStorage (${key}):`, error);
            return defaultValue;
        }
    },

    /**
     * Set item in localStorage
     * @param {string} key - Storage key
     * @param {*} value - Value to store (will be JSON stringified)
     * @returns {boolean} Success status
     */
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error(`Error writing to localStorage (${key}):`, error);

            // Handle QuotaExceededError
            if (error.name === 'QuotaExceededError') {
                console.warn('localStorage quota exceeded. Clearing old data...');
                this.clearOldCache();
            }

            return false;
        }
    },

    /**
     * Remove item from localStorage
     * @param {string} key - Storage key
     */
    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error(`Error removing from localStorage (${key}):`, error);
        }
    },

    /**
     * Clear all localStorage
     */
    clear() {
        try {
            localStorage.clear();
        } catch (error) {
            console.error('Error clearing localStorage:', error);
        }
    },

    /**
     * Check if localStorage is available
     * @returns {boolean} Availability status
     */
    isAvailable() {
        try {
            const test = '__storage_test__';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (error) {
            return false;
        }
    },

    /**
     * Get all keys in localStorage
     * @returns {string[]} Array of keys
     */
    keys() {
        try {
            return Object.keys(localStorage);
        } catch (error) {
            console.error('Error getting localStorage keys:', error);
            return [];
        }
    },

    /**
     * Clear old cache entries
     * (Used when quota is exceeded)
     */
    clearOldCache() {
        try {
            const weatherCache = this.get('weatherCache', {});
            const now = Date.now();
            const TTL = 600000; // 10 minutes

            // Remove expired cache entries
            Object.keys(weatherCache).forEach(key => {
                if (now - weatherCache[key].timestamp > TTL) {
                    delete weatherCache[key];
                }
            });

            this.set('weatherCache', weatherCache);
        } catch (error) {
            console.error('Error clearing old cache:', error);
        }
    }
};

export default storage;
