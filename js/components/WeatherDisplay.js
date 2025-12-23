// Weather Display Component - Displays weather data (from API or mocks)

import weatherAPI from '../services/weatherAPI.js';
import config from '../config.js';
import { formatDate, formatShortDate, getDayName, getWeatherIconUrl } from '../utils/helpers.js';

class WeatherDisplay {
    constructor(languageManager, favoritesManager = null) {
        this.languageManager = languageManager;
        this.favoritesManager = favoritesManager;
        this.currentWeatherContainer = document.getElementById('current-weather');
        this.hourlyForecastContainer = document.getElementById('hourly-forecast');
        this.hourlyTableContainer = document.getElementById('hourly-table');
        this.forecastContainer = document.getElementById('forecast');
        this.sunMoonWidget = document.getElementById('sun-moon-widget');
        this.weatherDetailsContainer = document.getElementById('weather-details');
        this.currentLocation = null;
        this.currentCity = null;
        this.usingMockData = config.useMockData;
    }

    /**
     * Display weather for location
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {string} cityName - Optional city name
     * @param {string} countryCode - Optional country code
     * @param {boolean} forceMock - Force use of mock data
     */
    async displayWeather(lat, lon, cityName = null, countryCode = null, forceMock = false) {
        this.currentLocation = { lat, lon };

        // Check if we should use mock data
        if (forceMock || !weatherAPI.isConfigured()) {
            console.log('⚠️ API key not configured, using mock data');
            await this.displayMockWeather();
            this.showApiKeyWarning();
            return;
        }

        try {
            // Show loading state
            this.showLoading();

            // Fetch weather data
            const lang = this.languageManager.getCurrentLanguage();
            const weatherData = await weatherAPI.getWeather(lat, lon, lang);
            const { current, hourly, forecast } = weatherData;

            // Add city name and country if provided
            if (cityName) {
                current.city = cityName;
                current.country = countryCode || '';
            }

            // Store current city info
            this.currentCity = {
                name: current.city,
                country: current.country,
                lat,
                lon
            };

            // Display data
            this.renderCurrentWeather(current);
            this.renderSunMoonWidget(current);
            this.renderWeatherDetails(current, lat, lon);
            this.renderHourlyForecast(hourly);
            this.renderHourlyTable(hourly);
            this.renderForecast(forecast);

            // Update favorites button after render
            this.updateFavoritesButton();

            // Dispatch event for favorites manager
            document.dispatchEvent(new CustomEvent('weatherUpdated', {
                detail: {
                    city: current.city,
                    country: current.country,
                    lat,
                    lon
                }
            }));

            this.usingMockData = false;

        } catch (error) {
            console.error('Error displaying weather:', error);
            this.handleError(error);
        }
    }

    /**
     * Display mock weather data
     */
    async displayMockWeather() {
        try {
            const response = await fetch('./data/mock-weather.json');
            const data = await response.json();

            // Store current city info
            this.currentCity = {
                name: data.current.city,
                country: data.current.country,
                lat: data.current.lat || config.defaultCity.lat,
                lon: data.current.lon || config.defaultCity.lon
            };

            // Add default values for missing data
            if (!data.current.sunrise) data.current.sunrise = null;
            if (!data.current.sunset) data.current.sunset = null;
            if (!data.current.uvIndexMax) data.current.uvIndexMax = 0;
            if (!data.current.timezone) data.current.timezone = 'UTC';

            this.renderCurrentWeather(data.current);
            this.renderSunMoonWidget(data.current);
            this.renderWeatherDetails(data.current, this.currentCity.lat, this.currentCity.lon);
            this.renderForecast(data.forecast);

            // Render empty hourly if not available
            if (data.hourly) {
                this.renderHourlyForecast(data.hourly);
                this.renderHourlyTable(data.hourly);
            }

            // Update favorites button after render
            this.updateFavoritesButton();

            this.usingMockData = true;
        } catch (error) {
            console.error('Error loading mock data:', error);
            this.showError(this.languageManager.getTranslation('errors.loading_error'));
        }
    }

    /**
     * Render current weather
     * @param {object} current - Current weather data
     */
    renderCurrentWeather(current) {
        const locale = this.languageManager.getLocale();
        const t = (key) => this.languageManager.getTranslation(key);

        const html = `
            <div class="current-weather-card fade-in">
                <div class="location">
                    <div class="location-info">
                        <h2 class="city-name">${current.city}, ${current.country}</h2>
                        <p class="date">${formatDate(new Date(current.date || Date.now()), locale)}</p>
                    </div>
                    <button class="favorite-toggle-btn"
                            aria-label="${t('favorites.add')}"
                            title="${t('favorites.add')}">
                        ☆
                    </button>
                </div>

                <div class="main-temp">
                    <img src="${getWeatherIconUrl(current.icon, '4x')}"
                         alt="${current.description}"
                         class="weather-icon">
                    <div class="temp-info">
                        <div class="temp">${current.temp}°C</div>
                        <p class="description">${current.description}</p>
                    </div>
                </div>

                <div class="weather-details">
                    <div class="detail-item">
                        <span class="label">${t('weather.feels_like')}</span>
                        <span class="value">${current.feelsLike}°C</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">${t('weather.humidity')}</span>
                        <span class="value">${current.humidity}%</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">${t('weather.wind_speed')}</span>
                        <span class="value">${current.windSpeed} ${t('units.meters_per_second')}</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">${t('weather.pressure')}</span>
                        <span class="value">${current.pressure} ${t('units.hectopascals')}</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">${t('weather.visibility')}</span>
                        <span class="value">${current.visibility} ${t('units.kilometers')}</span>
                    </div>
                    <div class="detail-item">
                        <span class="label">${t('weather.uv_index')}</span>
                        <span class="value">${current.uvIndex || 'N/A'}</span>
                    </div>
                </div>
            </div>
        `;

        this.currentWeatherContainer.innerHTML = html;
    }

    /**
     * Update favorites button with FavoritesManager
     */
    updateFavoritesButton() {
        if (!this.favoritesManager || !this.currentCity) {
            return;
        }

        const favoriteBtn = this.currentWeatherContainer.querySelector('.favorite-toggle-btn');
        if (favoriteBtn && this.currentCity) {
            const newBtn = this.favoritesManager.createAddButton(this.currentCity);
            favoriteBtn.replaceWith(newBtn);
        }
    }

    /**
     * Render Sun/Moon widget
     * @param {object} current - Current weather data
     */
    renderSunMoonWidget(current) {
        if (!this.sunMoonWidget) return;

        const locale = this.languageManager.getLocale();
        const t = (key) => this.languageManager.getTranslation(key);

        let sunriseTime = 'N/A';
        let sunsetTime = 'N/A';

        if (current.sunrise) {
            sunriseTime = current.sunrise.toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        if (current.sunset) {
            sunsetTime = current.sunset.toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        // Calculate moon phase (simplified)
        const getMoonPhase = () => {
            const date = new Date();
            let year = date.getFullYear();
            let month = date.getMonth() + 1;
            const day = date.getDate();

            let c = 0;
            let e = 0;
            let jd = 0;
            let b = 0;

            if (month < 3) {
                year--;
                month += 12;
            }

            ++month;
            c = 365.25 * year;
            e = 30.6 * month;
            jd = c + e + day - 694039.09;
            jd /= 29.5305882;
            b = parseInt(jd);
            jd -= b;
            b = Math.round(jd * 8);

            if (b >= 8) b = 0;

            const phases = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
            const phaseNames = {
                'ru': ['Новолуние', 'Растущий серп', 'Первая четверть', 'Растущая луна', 'Полнолуние', 'Убывающая луна', 'Последняя четверть', 'Убывающий серп'],
                'en': ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'],
                'uk': ['Новий місяць', 'Зростаючий серп', 'Перша чверть', 'Зростаючий місяць', 'Повний місяць', 'Спадний місяць', 'Остання чверть', 'Спадний серп']
            };

            const lang = this.languageManager.getCurrentLanguage();
            return {
                icon: phases[b],
                name: phaseNames[lang] ? phaseNames[lang][b] : phaseNames['en'][b]
            };
        };

        const moonPhase = getMoonPhase();

        // Get UV index level
        const getUVLevel = (uv) => {
            if (uv < 3) return { class: 'uv-low', label: t('weather.uv_low') || 'Low' };
            if (uv < 6) return { class: 'uv-moderate', label: t('weather.uv_moderate') || 'Moderate' };
            return { class: 'uv-high', label: t('weather.uv_high') || 'High' };
        };

        const uvLevel = getUVLevel(current.uvIndexMax || 0);

        const html = `
            <div class="sun-moon-row">
                <div class="sun-moon-item">
                    <div class="sun-moon-icon sun-icon">☀️</div>
                    <div class="sun-moon-info">
                        <span class="sun-moon-label">${t('weather.sunrise') || 'Sunrise'}</span>
                        <div class="sun-moon-time">${sunriseTime}</div>
                    </div>
                </div>
                <div class="sun-moon-item">
                    <div class="sun-moon-icon moon-icon">🌙</div>
                    <div class="sun-moon-info">
                        <span class="sun-moon-label">${t('weather.sunset') || 'Sunset'}</span>
                        <div class="sun-moon-time">${sunsetTime}</div>
                    </div>
                </div>
            </div>
            <div class="moon-phase">
                <span class="moon-phase-icon">${moonPhase.icon}</span>
                <span class="moon-phase-text">${moonPhase.name}</span>
            </div>
            <div class="uv-index">
                <span class="uv-label">${t('weather.uv_index') || 'UV Index'}</span>
                <span class="uv-value ${uvLevel.class}">${current.uvIndexMax || 0}</span>
                <span class="uv-label">${uvLevel.label}</span>
            </div>
        `;

        this.sunMoonWidget.innerHTML = html;
    }

    /**
     * Render weather details cards
     * @param {object} current - Current weather data
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     */
    renderWeatherDetails(current, lat, lon) {
        if (!this.weatherDetailsContainer) return;

        const t = (key) => this.languageManager.getTranslation(key);

        const html = `
            <div class="detail-item-card">
                <span class="label">${t('weather.coordinates') || 'Coordinates'}</span>
                <span class="value">${lat.toFixed(4)}°, ${lon.toFixed(4)}°</span>
            </div>
            <div class="detail-item-card">
                <span class="label">${t('weather.timezone') || 'Timezone'}</span>
                <span class="value">${current.timezone || 'UTC'}</span>
            </div>
            <div class="detail-item-card">
                <span class="label">${t('weather.wind_direction') || 'Wind Dir.'}</span>
                <span class="value">${current.windDeg}°</span>
            </div>
            <div class="detail-item-card">
                <span class="label">${t('weather.precipitation') || 'Precipitation'}</span>
                <span class="value">${current.precipitation} mm</span>
            </div>
        `;

        this.weatherDetailsContainer.innerHTML = html;
    }

    /**
     * Render detailed hourly table
     * @param {array} hourly - Hourly forecast data array
     */
    renderHourlyTable(hourly) {
        if (!this.hourlyTableContainer) return;

        const t = (key) => this.languageManager.getTranslation(key);
        const locale = this.languageManager.getLocale();

        const rows = hourly.map((hour) => {
            const timeStr = hour.time.toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit'
            });
            const dateStr = hour.time.toLocaleDateString(locale, {
                day: 'numeric',
                month: 'short'
            });

            // Wind direction arrow
            const windArrow = `<span class="wind-direction" style="transform: rotate(${hour.windDirection}deg)">↓</span>`;

            return `
                <tr>
                    <td class="time-cell">${dateStr} ${timeStr}</td>
                    <td class="icon-cell"><img src="${hour.icon}" alt="Weather" /></td>
                    <td class="temp-cell">${hour.temp}°C</td>
                    <td>${hour.feelsLike}°C</td>
                    <td class="wind-cell">${windArrow} ${hour.windSpeed} m/s</td>
                    <td>${hour.precipitationProb}%</td>
                    <td>${hour.precipitation} mm</td>
                    <td>${hour.humidity}%</td>
                </tr>
            `;
        }).join('');

        const html = `
            <thead>
                <tr>
                    <th>${t('weather.time') || 'Time'}</th>
                    <th></th>
                    <th>${t('weather.temperature') || 'Temp'}</th>
                    <th>${t('weather.feels_like') || 'Feels Like'}</th>
                    <th>${t('weather.wind') || 'Wind'}</th>
                    <th>${t('weather.precip_prob') || 'Precip. %'}</th>
                    <th>${t('weather.precip_amount') || 'Precip.'}</th>
                    <th>${t('weather.humidity') || 'Humidity'}</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        `;

        this.hourlyTableContainer.innerHTML = html;
    }

    /**
     * Render hourly forecast
     * @param {array} hourly - Hourly forecast data array
     */
    renderHourlyForecast(hourly) {
        if (!this.hourlyForecastContainer) return;

        const html = hourly.map((hour, index) => {
            const time = hour.time;
            const timeStr = time.toLocaleTimeString(this.languageManager.getLocale(), {
                hour: '2-digit',
                minute: '2-digit'
            });

            return `
                <div class="hourly-card ${hour.isCurrent ? 'current' : ''} fade-in stagger-${Math.min(index + 1, 10)}">
                    <div class="hourly-time">${timeStr}</div>
                    <img src="${hour.icon}"
                         alt="Weather"
                         class="hourly-icon">
                    <div class="hourly-temp">${hour.temp}°</div>
                    <div class="hourly-details">
                        <div class="hourly-detail">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" fill="currentColor"/>
                            </svg>
                            ${hour.precipitationProb}%
                        </div>
                        <div class="hourly-detail">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                                <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2" stroke="currentColor" stroke-width="2"/>
                            </svg>
                            ${hour.windSpeed}m/s
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        this.hourlyForecastContainer.innerHTML = html;

        // Add scroll indicators
        this.setupHourlyScroll();
    }

    /**
     * Setup hourly forecast scroll indicators
     */
    setupHourlyScroll() {
        const container = this.hourlyForecastContainer;
        if (!container) return;

        const parent = container.parentElement;

        const updateScrollIndicators = () => {
            const scrollLeft = container.scrollLeft;
            const scrollWidth = container.scrollWidth;
            const clientWidth = container.clientWidth;

            if (scrollLeft > 10) {
                parent.classList.add('has-scroll-left');
            } else {
                parent.classList.remove('has-scroll-left');
            }

            if (scrollLeft < scrollWidth - clientWidth - 10) {
                parent.classList.add('has-scroll-right');
            } else {
                parent.classList.remove('has-scroll-right');
            }
        };

        container.addEventListener('scroll', updateScrollIndicators);
        updateScrollIndicators();
    }

    /**
     * Render forecast
     * @param {array} forecast - Forecast data array
     */
    renderForecast(forecast) {
        const locale = this.languageManager.getLocale();

        const html = forecast.map((day, index) => {
            const date = new Date(day.date);
            const dayName = getDayName(date, locale, true);
            const shortDate = formatShortDate(date, locale);

            return `
                <div class="forecast-card fade-in stagger-${index + 1}">
                    <p class="day">${dayName}</p>
                    <p class="date">${shortDate}</p>
                    <img src="${getWeatherIconUrl(day.icon)}"
                         alt="${day.description}"
                         class="forecast-icon">
                    <div class="temps">
                        <span class="temp-max">${day.tempMax}°</span>
                        <span class="temp-min">${day.tempMin}°</span>
                    </div>
                    <div class="precipitation">${day.precipitation}%</div>
                </div>
            `;
        }).join('');

        this.forecastContainer.innerHTML = html;
    }

    /**
     * Show loading state
     */
    showLoading() {
        this.currentWeatherContainer.innerHTML = `
            <div class="skeleton skeleton-current-weather"></div>
        `;

        this.forecastContainer.innerHTML = `
            <div class="skeleton-forecast">
                ${Array(7).fill('<div class="skeleton skeleton-forecast-card"></div>').join('')}
            </div>
        `;
    }

    /**
     * Show error message
     * @param {string} message - Error message
     */
    showError(message) {
        this.currentWeatherContainer.innerHTML = `
            <div class="error-message fade-in">
                <p>${message}</p>
                <button onclick="window.app.weatherDisplay.displayWeather(${this.currentLocation?.lat || 50.4501}, ${this.currentLocation?.lon || 30.5234}, true)">
                    ${this.languageManager.getTranslation('loading.please_wait')}
                </button>
            </div>
        `;
    }

    /**
     * Handle API errors
     * @param {Error} error - Error object
     */
    handleError(error) {
        let errorKey = 'errors.unknown_error';

        if (error.message.includes('INVALID_API_KEY')) {
            errorKey = 'errors.api_error';
            console.error('❌ Invalid API key. Please check your config.js');
        } else if (error.message.includes('CITY_NOT_FOUND')) {
            errorKey = 'errors.city_not_found';
        } else if (error.message.includes('API_ERROR')) {
            errorKey = 'errors.api_error';
        } else if (!navigator.onLine) {
            errorKey = 'errors.network_error';
        }

        const errorMessage = this.languageManager.getTranslation(errorKey);
        this.showError(errorMessage);

        // Fallback to mock data
        console.log('⚠️ Falling back to mock data');
        this.displayMockWeather();
    }

    /**
     * Show API key warning
     */
    showApiKeyWarning() {
        const warning = document.createElement('div');
        warning.className = 'notification notification-warning show';
        warning.innerHTML = `
            <strong>⚠️ Using Mock Data</strong><br>
            Add your OpenWeatherMap API key to config.js to get real weather data.<br>
            <small>Free API key: <a href="https://openweathermap.org/api" target="_blank">https://openweathermap.org/api</a></small>
        `;
        document.body.appendChild(warning);

        setTimeout(() => {
            warning.classList.remove('show');
            setTimeout(() => warning.remove(), 300);
        }, 8000);
    }

    /**
     * Refresh weather data
     */
    async refresh() {
        if (this.currentLocation) {
            await this.displayWeather(this.currentLocation.lat, this.currentLocation.lon);
        }
    }

    /**
     * Get current location
     * @returns {object|null} Current location
     */
    getCurrentLocation() {
        return this.currentLocation;
    }

    /**
     * Check if using mock data
     * @returns {boolean}
     */
    isUsingMockData() {
        return this.usingMockData;
    }
}

export default WeatherDisplay;
