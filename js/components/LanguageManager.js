// Language Manager - Manages multilingual support

import storage from '../utils/storage.js';

class LanguageManager {
    constructor() {
        this.currentLanguage = null;
        this.translations = {};
        this.supportedLanguages = ['en', 'ru', 'uk'];
    }

    /**
     * Initialize language manager
     */
    async init() {
        // Get initial language
        this.currentLanguage = this.getInitialLanguage();

        // Load translations
        await this.loadTranslations(this.currentLanguage);

        // Apply translations to DOM
        this.applyTranslations();

        // Attach event listeners
        this.attachEventListeners();

        console.log(`🌍 Language initialized: ${this.currentLanguage}`);
    }

    /**
     * Get initial language (from localStorage or browser)
     * @returns {string} Language code
     */
    getInitialLanguage() {
        // 1. Check localStorage
        const savedLang = storage.get('language');
        if (savedLang && this.supportedLanguages.includes(savedLang)) {
            return savedLang;
        }

        // 2. Detect browser language
        const browserLang = navigator.language.split('-')[0].toLowerCase();
        if (this.supportedLanguages.includes(browserLang)) {
            return browserLang;
        }

        // 3. Default to English
        return 'en';
    }

    /**
     * Load translations from JSON file
     * @param {string} lang - Language code
     */
    async loadTranslations(lang) {
        try {
            const response = await fetch(`./locales/${lang}.json`);

            if (!response.ok) {
                throw new Error(`Failed to load language file: ${lang}`);
            }

            this.translations = await response.json();
            this.currentLanguage = lang;
            storage.set('language', lang);

            console.log(`📖 Translations loaded: ${lang}`);
        } catch (error) {
            console.error('Error loading translations:', error);

            // Fallback to English
            if (lang !== 'en') {
                console.warn('Falling back to English...');
                await this.loadTranslations('en');
            }
        }
    }

    /**
     * Apply translations to DOM elements with data-i18n attribute
     */
    applyTranslations() {
        // Find all elements with data-i18n attribute
        document.querySelectorAll('[data-i18n]').forEach(element => {
            const key = element.dataset.i18n;
            const translation = this.getTranslation(key);

            // Update element content
            if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
                if (element.placeholder !== undefined) {
                    element.placeholder = translation;
                }
            } else {
                element.textContent = translation;
            }
        });

        // Update document language attribute
        document.documentElement.lang = this.currentLanguage;

        // Update locale-specific formatting (dates, numbers)
        this.updateLocalizedContent();
    }

    /**
     * Get translation by key (supports nested keys like "weather.feels_like")
     * @param {string} key - Translation key
     * @returns {string} Translation or key if not found
     */
    getTranslation(key) {
        const keys = key.split('.');
        let result = this.translations;

        for (const k of keys) {
            result = result?.[k];
            if (result === undefined) {
                console.warn(`Translation not found: ${key}`);
                return key;
            }
        }

        return result;
    }

    /**
     * Get translation with replacements
     * @param {string} key - Translation key
     * @param {object} replacements - Object with replacements {placeholder: value}
     * @returns {string} Translated and replaced string
     */
    t(key, replacements = {}) {
        let translation = this.getTranslation(key);

        // Replace placeholders like {name}, {count}
        Object.keys(replacements).forEach(placeholder => {
            const regex = new RegExp(`{${placeholder}}`, 'g');
            translation = translation.replace(regex, replacements[placeholder]);
        });

        return translation;
    }

    /**
     * Change language
     * @param {string} lang - New language code
     */
    async changeLanguage(lang) {
        if (!this.supportedLanguages.includes(lang)) {
            console.warn(`Language not supported: ${lang}`);
            return;
        }

        if (lang === this.currentLanguage) {
            return;
        }

        // Load new translations
        await this.loadTranslations(lang);

        // Apply to DOM
        this.applyTranslations();

        // Update UI
        this.updateUI(lang);

        // Dispatch event
        document.dispatchEvent(new CustomEvent('languageChanged', {
            detail: { language: lang }
        }));

        console.log(`✅ Language changed to: ${lang}`);
    }

    /**
     * Update UI to reflect current language
     * @param {string} lang - Language code
     */
    updateUI(lang) {
        // Update language buttons
        const langButtons = document.querySelectorAll('[data-lang-option]');
        langButtons.forEach(button => {
            const isActive = button.dataset.langOption === lang;
            button.classList.toggle('active', isActive);
        });
    }

    /**
     * Attach event listeners to language buttons
     */
    attachEventListeners() {
        const langButtons = document.querySelectorAll('[data-lang-option]');

        langButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const lang = e.currentTarget.dataset.langOption;
                this.changeLanguage(lang);
            });
        });
    }

    /**
     * Update localized content (dates, numbers in dynamic content)
     */
    updateLocalizedContent() {
        // This will be called when language changes
        // Used to update dynamic content like weather data
        // Will be implemented in WeatherDisplay component
    }

    /**
     * Get current language
     * @returns {string} Current language code
     */
    getCurrentLanguage() {
        return this.currentLanguage;
    }

    /**
     * Get locale for Intl API (converts 'en' to 'en-US', 'ru' to 'ru-RU', etc.)
     * @returns {string} Locale string
     */
    getLocale() {
        const localeMap = {
            'en': 'en-US',
            'ru': 'ru-RU',
            'uk': 'uk-UA'
        };

        return localeMap[this.currentLanguage] || 'en-US';
    }
}

export default LanguageManager;
