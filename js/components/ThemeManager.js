// Theme Manager - Manages light/dark/system themes

import storage from '../utils/storage.js';

class ThemeManager {
    constructor() {
        this.currentTheme = null;
        this.systemTheme = this.getSystemTheme();
        this.init();
    }

    /**
     * Initialize theme manager
     */
    init() {
        // Get initial theme
        this.currentTheme = this.getInitialTheme();

        // Apply theme
        this.applyTheme(this.currentTheme);

        // Attach event listeners
        this.attachEventListeners();

        // Watch for system theme changes
        this.watchSystemTheme();

        console.log(`🎨 Theme initialized: ${this.currentTheme}`);
    }

    /**
     * Get initial theme (from localStorage or system)
     * @returns {string} Theme name (light/dark/system)
     */
    getInitialTheme() {
        // 1. Check localStorage
        const savedTheme = storage.get('theme');
        if (savedTheme && ['light', 'dark', 'system'].includes(savedTheme)) {
            return savedTheme;
        }

        // 2. Default to system
        return 'system';
    }

    /**
     * Get system theme preference
     * @returns {string} 'light' or 'dark'
     */
    getSystemTheme() {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
        return 'light';
    }

    /**
     * Apply theme to document
     * @param {string} theme - Theme name (light/dark/system)
     */
    applyTheme(theme) {
        let actualTheme = theme;

        // If system, use actual system preference
        if (theme === 'system') {
            actualTheme = this.systemTheme;
        }

        // Apply theme to document
        document.documentElement.setAttribute('data-theme', actualTheme);

        // Update current theme
        this.currentTheme = theme;

        // Save to localStorage
        storage.set('theme', theme);

        // Update UI
        this.updateUI(theme);

        // Dispatch event
        document.dispatchEvent(new CustomEvent('themeChanged', {
            detail: { theme, actualTheme }
        }));

        console.log(`✨ Theme applied: ${theme} (actual: ${actualTheme})`);
    }

    /**
     * Update UI to reflect current theme
     * @param {string} theme - Theme name
     */
    updateUI(theme) {
        // Update theme buttons
        const themeButtons = document.querySelectorAll('[data-theme-option]');
        themeButtons.forEach(button => {
            const isActive = button.dataset.themeOption === theme;
            button.classList.toggle('active', isActive);
        });
    }

    /**
     * Attach event listeners to theme buttons
     */
    attachEventListeners() {
        const themeButtons = document.querySelectorAll('[data-theme-option]');

        themeButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const theme = e.currentTarget.dataset.themeOption;
                this.applyTheme(theme);
            });
        });
    }

    /**
     * Watch for system theme changes
     */
    watchSystemTheme() {
        if (!window.matchMedia) return;

        const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');

        // Modern browsers
        if (darkModeQuery.addEventListener) {
            darkModeQuery.addEventListener('change', (e) => {
                this.systemTheme = e.matches ? 'dark' : 'light';

                // Re-apply theme if currently using system
                if (this.currentTheme === 'system') {
                    this.applyTheme('system');
                }
            });
        }
        // Legacy browsers
        else if (darkModeQuery.addListener) {
            darkModeQuery.addListener((e) => {
                this.systemTheme = e.matches ? 'dark' : 'light';

                if (this.currentTheme === 'system') {
                    this.applyTheme('system');
                }
            });
        }
    }

    /**
     * Toggle between light and dark
     */
    toggle() {
        const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.applyTheme(newTheme);
    }

    /**
     * Get current active theme (resolved)
     * @returns {string} 'light' or 'dark'
     */
    getActiveTheme() {
        if (this.currentTheme === 'system') {
            return this.systemTheme;
        }
        return this.currentTheme;
    }
}

export default ThemeManager;
