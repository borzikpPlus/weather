// Map Manager Component - Manage Leaflet interactive map
// Display weather markers, favorites, and handle map interactions

class MapManager {
    constructor(weatherDisplay, favoritesManager, languageManager) {
        this.weatherDisplay = weatherDisplay;
        this.favoritesManager = favoritesManager;
        this.languageManager = languageManager;

        // Map instance
        this.map = null;
        this.mapContainer = document.getElementById('map');

        // Markers
        this.currentMarker = null;
        this.favoriteMarkers = [];
        this.clickMarker = null;

        // Weather Layers
        this.weatherLayers = {
            temperature: null,
            precipitation: null,
            clouds: null,
            wind: null,
            pressure: null
        };
        this.activeWeatherLayer = null;

        // Animation state
        this.rainAnimationFrames = [];
        this.rainAnimationIndex = 0;
        this.rainAnimationInterval = null;
        this.isAnimating = false;

        // State
        this.isInitialized = false;

        // Initialize if Leaflet is loaded
        if (typeof L !== 'undefined') {
            this.init();
        } else {
            console.warn('Leaflet library not loaded. Map will not initialize.');
        }
    }

    /**
     * Initialize map
     */
    init() {
        if (!this.mapContainer) {
            console.error('Map container not found');
            return;
        }

        try {
            // Create map instance
            this.map = L.map('map', {
                center: [50.4501, 30.5234], // Default: Kyiv
                zoom: 5,
                zoomControl: true,
                attributionControl: true
            });

            // Add tile layer (OpenStreetMap)
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 18,
                minZoom: 2
            }).addTo(this.map);

            // Setup event listeners
            this.setupEventListeners();

            // Setup layer controls
            this.setupLayerControls();

            this.isInitialized = true;
            console.log('🗺️ MapManager initialized');

        } catch (error) {
            console.error('Error initializing map:', error);
        }
    }

    /**
     * Setup layer control buttons
     */
    setupLayerControls() {
        const layerButtons = document.querySelectorAll('.layer-btn');

        layerButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const layerType = btn.dataset.layer;

                // Toggle active class
                if (this.activeWeatherLayer === layerType) {
                    btn.classList.remove('active', 'animated');
                    this.removeWeatherLayer();
                } else {
                    // Remove active and animated from all buttons
                    layerButtons.forEach(b => b.classList.remove('active', 'animated'));
                    // Add active to clicked button
                    btn.classList.add('active');
                    // Add layer
                    this.toggleWeatherLayer(layerType);
                }
            });
        });

        // Listen to layer changes
        document.addEventListener('weatherLayerChanged', (e) => {
            const { layerType, animated } = e.detail;

            // Update button states
            layerButtons.forEach(btn => {
                if (btn.dataset.layer === layerType) {
                    btn.classList.add('active');
                    // Add animated class if layer is animated
                    if (animated) {
                        btn.classList.add('animated');
                    }
                } else {
                    btn.classList.remove('active', 'animated');
                }
            });
        });
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Map click - show weather for location
        this.map.on('click', (e) => {
            this.handleMapClick(e.latlng);
        });

        // Listen to weather updates
        document.addEventListener('weatherUpdated', (e) => {
            const { lat, lon } = e.detail;
            this.updateCurrentMarker(lat, lon);
        });

        // Listen to favorites changes
        document.addEventListener('favoriteAdded', () => {
            this.updateFavoriteMarkers();
        });

        document.addEventListener('favoriteRemoved', () => {
            this.updateFavoriteMarkers();
        });
    }

    /**
     * Handle map click
     * @param {Object} latlng - Leaflet LatLng object
     */
    async handleMapClick(latlng) {
        const { lat, lng } = latlng;

        // Remove previous click marker if exists
        if (this.clickMarker) {
            this.map.removeLayer(this.clickMarker);
        }

        // Create temporary marker
        this.clickMarker = L.marker([lat, lng], {
            icon: this.createCustomIcon('🌍', '#3b82f6')
        }).addTo(this.map);

        // Create popup
        const popupContent = this.createWeatherPopup(lat, lng);
        this.clickMarker.bindPopup(popupContent).openPopup();
    }

    /**
     * Create weather popup content
     * @param {number} lat - Latitude
     * @param {number} lng - Longitude
     * @returns {string} HTML content
     */
    createWeatherPopup(lat, lng) {
        const t = (key) => this.languageManager.t(key);

        return `
            <div class="map-popup">
                <h3>${lat.toFixed(4)}, ${lng.toFixed(4)}</h3>
                <p>${t('map.click_for_weather')}</p>
                <button class="show-weather-btn" onclick="window.app.mapManager.showWeatherForLocation(${lat}, ${lng})">
                    ${t('map.show_weather')}
                </button>
            </div>
        `;
    }

    /**
     * Show weather for location
     * @param {number} lat - Latitude
     * @param {number} lng - Longitude
     */
    async showWeatherForLocation(lat, lng) {
        if (this.weatherDisplay) {
            // Scroll to weather section
            document.getElementById('current-weather')?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });

            // Display weather
            await this.weatherDisplay.displayWeather(lat, lng);
        }

        // Remove click marker after showing weather
        if (this.clickMarker) {
            this.map.removeLayer(this.clickMarker);
            this.clickMarker = null;
        }
    }

    /**
     * Update current location marker
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     */
    updateCurrentMarker(lat, lon) {
        // Remove old marker
        if (this.currentMarker) {
            this.map.removeLayer(this.currentMarker);
        }

        // Create new marker
        this.currentMarker = L.marker([lat, lon], {
            icon: this.createCustomIcon('📍', '#ef4444')
        }).addTo(this.map);

        // Add popup
        const cityName = this.weatherDisplay?.currentCity?.name || 'Current Location';
        this.currentMarker.bindPopup(`<strong>${cityName}</strong>`);

        // Center map on marker
        this.map.setView([lat, lon], 10, {
            animate: true,
            duration: 1
        });
    }

    /**
     * Update favorite markers on map
     */
    updateFavoriteMarkers() {
        // Remove all favorite markers
        this.favoriteMarkers.forEach(marker => {
            this.map.removeLayer(marker);
        });
        this.favoriteMarkers = [];

        // Get favorites
        const favorites = this.favoritesManager?.getFavorites() || [];

        // Add markers for each favorite
        favorites.forEach(city => {
            const marker = L.marker([city.lat, city.lon], {
                icon: this.createCustomIcon('⭐', '#fbbf24')
            }).addTo(this.map);

            // Add popup with click handler
            const popupContent = `
                <div class="map-popup">
                    <h3>${city.name}</h3>
                    <p>${city.country}</p>
                    <button class="show-weather-btn" onclick="window.app.mapManager.showWeatherForLocation(${city.lat}, ${city.lon})">
                        ${this.languageManager.t('map.show_weather')}
                    </button>
                </div>
            `;

            marker.bindPopup(popupContent);

            this.favoriteMarkers.push(marker);
        });
    }

    /**
     * Create custom icon
     * @param {string} emoji - Emoji character
     * @param {string} color - Background color
     * @returns {L.DivIcon} Leaflet DivIcon
     */
    createCustomIcon(emoji, color) {
        return L.divIcon({
            html: `
                <div style="
                    background-color: ${color};
                    width: 32px;
                    height: 32px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 18px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                    border: 2px solid white;
                ">
                    ${emoji}
                </div>
            `,
            className: 'custom-marker',
            iconSize: [32, 32],
            iconAnchor: [16, 32],
            popupAnchor: [0, -32]
        });
    }

    /**
     * Add weather overlay layer
     * @param {string} layerType - Type of layer (temperature, precipitation, clouds, wind, pressure)
     */
    addWeatherLayer(layerType = 'temperature') {
        // Remove active layer if exists
        if (this.activeWeatherLayer) {
            this.removeWeatherLayer();
        }

        // OpenWeatherMap tile layers (free tier available)
        // Note: For production, add your OpenWeatherMap API key
        const owmApiKey = 'YOUR_OWM_API_KEY_HERE'; // Users can add their key

        const layerUrls = {
            temperature: `https://tile.openweathermap.org/map/temp_new/{z}/{x}/{y}.png?appid=${owmApiKey}`,
            precipitation: `https://tile.openweathermap.org/map/precipitation_new/{z}/{x}/{y}.png?appid=${owmApiKey}`,
            clouds: `https://tile.openweathermap.org/map/clouds_new/{z}/{x}/{y}.png?appid=${owmApiKey}`,
            wind: `https://tile.openweathermap.org/map/wind_new/{z}/{x}/{y}.png?appid=${owmApiKey}`,
            pressure: `https://tile.openweathermap.org/map/pressure_new/{z}/{x}/{y}.png?appid=${owmApiKey}`
        };

        // Use RainViewer for animated precipitation (free, no API key)
        if (layerType === 'precipitation') {
            this.addRainViewerLayer();
            return;
        }

        // Use animated wind particles
        if (layerType === 'wind') {
            this.addWindLayer();
            return;
        }

        // Use animated clouds
        if (layerType === 'clouds') {
            this.addAnimatedCloudsLayer();
            return;
        }

        if (!layerUrls[layerType]) {
            console.error(`Unknown layer type: ${layerType}`);
            return;
        }

        // Create tile layer
        const layer = L.tileLayer(layerUrls[layerType], {
            attribution: 'Weather data &copy; <a href="https://openweathermap.org">OpenWeatherMap</a>',
            opacity: 0.6,
            maxZoom: 18
        });

        // Add to map
        layer.addTo(this.map);
        this.weatherLayers[layerType] = layer;
        this.activeWeatherLayer = layerType;

        console.log(`🌦️ Added ${layerType} weather layer`);

        // Dispatch event
        document.dispatchEvent(new CustomEvent('weatherLayerChanged', {
            detail: { layerType }
        }));
    }

    /**
     * Add RainViewer precipitation layer with animation (free API)
     */
    async addRainViewerLayer() {
        try {
            // Get latest radar data from RainViewer
            const response = await fetch('https://api.rainviewer.com/public/weather-maps.json');
            const data = await response.json();

            if (data.radar && data.radar.past && data.radar.past.length > 0) {
                // Collect all frames (past + nowcast)
                const frames = [...data.radar.past];

                // Add nowcast frames if available (future prediction)
                if (data.radar.nowcast && data.radar.nowcast.length > 0) {
                    frames.push(...data.radar.nowcast);
                }

                // Clear previous animation
                this.stopRainAnimation();
                this.rainAnimationFrames = [];

                // Create layers for all frames
                frames.forEach((frame) => {
                    const tileUrl = `https://tilecache.rainviewer.com${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;

                    const layer = L.tileLayer(tileUrl, {
                        attribution: 'Rain data &copy; <a href="https://rainviewer.com">RainViewer</a>',
                        opacity: 0,
                        maxZoom: 18,
                        tileSize: 256
                    });

                    this.rainAnimationFrames.push({
                        layer: layer,
                        timestamp: frame.time
                    });
                });

                // Add all layers to map (hidden initially)
                this.rainAnimationFrames.forEach(frame => {
                    frame.layer.addTo(this.map);
                });

                // Store in weatherLayers for cleanup
                this.weatherLayers.precipitation = this.rainAnimationFrames;
                this.activeWeatherLayer = 'precipitation';

                console.log(`🌧️ Added RainViewer animation with ${frames.length} frames`);

                // Start animation
                this.startRainAnimation();

                // Dispatch event
                document.dispatchEvent(new CustomEvent('weatherLayerChanged', {
                    detail: { layerType: 'precipitation', animated: true, frames: frames.length }
                }));
            }
        } catch (error) {
            console.error('Error loading RainViewer layer:', error);
        }
    }

    /**
     * Start rain animation
     */
    startRainAnimation() {
        if (this.rainAnimationFrames.length === 0) return;

        this.isAnimating = true;
        this.rainAnimationIndex = 0;

        // Show first frame
        this.showRainFrame(0);

        // Animate at 15 FPS (smooth but not too fast)
        this.rainAnimationInterval = setInterval(() => {
            this.rainAnimationIndex = (this.rainAnimationIndex + 1) % this.rainAnimationFrames.length;
            this.showRainFrame(this.rainAnimationIndex);
        }, 500); // Change frame every 500ms

        console.log('▶️ Rain animation started');
    }

    /**
     * Stop rain animation
     */
    stopRainAnimation() {
        if (this.rainAnimationInterval) {
            clearInterval(this.rainAnimationInterval);
            this.rainAnimationInterval = null;
        }
        this.isAnimating = false;

        // Hide all frames
        this.rainAnimationFrames.forEach(frame => {
            if (frame.layer) {
                frame.layer.setOpacity(0);
            }
        });

        console.log('⏸️ Rain animation stopped');
    }

    /**
     * Show specific rain frame
     * @param {number} index - Frame index
     */
    showRainFrame(index) {
        if (!this.rainAnimationFrames[index]) return;

        // Hide all frames
        this.rainAnimationFrames.forEach((frame, i) => {
            if (frame.layer) {
                frame.layer.setOpacity(i === index ? 0.7 : 0);
            }
        });
    }

    /**
     * Add animated wind layer with particles
     */
    async addWindLayer() {
        try {
            // Create canvas overlay for wind particles
            const WindOverlay = L.Layer.extend({
                onAdd: function(map) {
                    this._map = map;

                    // Create canvas
                    const canvas = L.DomUtil.create('canvas', 'wind-canvas');
                    const size = map.getSize();
                    canvas.width = size.x;
                    canvas.height = size.y;
                    canvas.style.position = 'absolute';
                    canvas.style.top = '0';
                    canvas.style.left = '0';
                    canvas.style.pointerEvents = 'none';
                    canvas.style.zIndex = '400';

                    this._canvas = canvas;
                    this._ctx = canvas.getContext('2d');

                    // Add to map pane
                    map.getPanes().overlayPane.appendChild(canvas);

                    // Initialize particles
                    this.initParticles();

                    // Start animation
                    this.animate();

                    // Update on map move/zoom
                    map.on('move zoom', () => this.reset());
                },

                onRemove: function(map) {
                    L.DomUtil.remove(this._canvas);
                    map.off('move zoom', this.reset);
                    if (this._animationFrame) {
                        cancelAnimationFrame(this._animationFrame);
                    }
                },

                initParticles: function() {
                    this.particles = [];
                    const particleCount = 1000;

                    for (let i = 0; i < particleCount; i++) {
                        this.particles.push({
                            x: Math.random() * this._canvas.width,
                            y: Math.random() * this._canvas.height,
                            vx: (Math.random() - 0.5) * 4,
                            vy: (Math.random() - 0.5) * 4,
                            life: Math.random() * 100,
                            maxLife: 100
                        });
                    }
                },

                reset: function() {
                    const size = this._map.getSize();
                    this._canvas.width = size.x;
                    this._canvas.height = size.y;
                    this.initParticles();
                },

                animate: function() {
                    const ctx = this._ctx;
                    const width = this._canvas.width;
                    const height = this._canvas.height;

                    // Clear canvas with fade effect
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
                    ctx.fillRect(0, 0, width, height);

                    // Update and draw particles
                    this.particles.forEach(p => {
                        // Update position
                        p.x += p.vx;
                        p.y += p.vy;
                        p.life--;

                        // Reset particle if dead or out of bounds
                        if (p.life <= 0 || p.x < 0 || p.x > width || p.y < 0 || p.y > height) {
                            p.x = Math.random() * width;
                            p.y = Math.random() * height;
                            p.life = p.maxLife;
                        }

                        // Draw particle
                        const alpha = p.life / p.maxLife;
                        ctx.strokeStyle = `rgba(100, 200, 255, ${alpha * 0.6})`;
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3);
                        ctx.stroke();
                    });

                    // Continue animation
                    this._animationFrame = requestAnimationFrame(() => this.animate());
                }
            });

            const windLayer = new WindOverlay();
            windLayer.addTo(this.map);

            this.weatherLayers.wind = windLayer;
            this.activeWeatherLayer = 'wind';

            console.log('💨 Added animated wind layer');

            // Dispatch event
            document.dispatchEvent(new CustomEvent('weatherLayerChanged', {
                detail: { layerType: 'wind', animated: true }
            }));

        } catch (error) {
            console.error('Error creating wind layer:', error);
        }
    }

    /**
     * Add animated clouds layer using Windy tiles (free)
     */
    async addAnimatedCloudsLayer() {
        try {
            // Using Windy tiles for clouds (free, no API key needed)
            // Create multiple layers for animation effect
            const baseUrl = 'https://tiles.windy.com/tiles/v10.0/satellite/{z}/{x}/{y}.jpg';

            const CloudsOverlay = L.Layer.extend({
                onAdd: function(map) {
                    this._map = map;

                    // Create two layers for crossfade animation
                    this.layer1 = L.tileLayer(baseUrl, {
                        attribution: 'Clouds data &copy; <a href="https://windy.com">Windy</a>',
                        opacity: 0.5,
                        maxZoom: 18
                    });

                    this.layer2 = L.tileLayer(baseUrl, {
                        opacity: 0,
                        maxZoom: 18
                    });

                    this.layer1.addTo(map);
                    this.layer2.addTo(map);

                    // Animate opacity for breathing effect
                    this.animating = true;
                    this.animateClouds();
                },

                onRemove: function(map) {
                    this.animating = false;
                    if (this.layer1) map.removeLayer(this.layer1);
                    if (this.layer2) map.removeLayer(this.layer2);
                },

                animateClouds: function() {
                    if (!this.animating) return;

                    let opacity = 0.5;
                    let direction = 1;

                    const animate = () => {
                        if (!this.animating) return;

                        opacity += direction * 0.01;

                        if (opacity >= 0.7) direction = -1;
                        if (opacity <= 0.3) direction = 1;

                        if (this.layer1) {
                            this.layer1.setOpacity(opacity);
                        }

                        requestAnimationFrame(animate);
                    };

                    animate();
                }
            });

            const cloudsLayer = new CloudsOverlay();
            cloudsLayer.addTo(this.map);

            this.weatherLayers.clouds = cloudsLayer;
            this.activeWeatherLayer = 'clouds';

            console.log('☁️ Added animated clouds layer');

            // Dispatch event
            document.dispatchEvent(new CustomEvent('weatherLayerChanged', {
                detail: { layerType: 'clouds', animated: true }
            }));

        } catch (error) {
            console.error('Error creating clouds layer:', error);
        }
    }

    /**
     * Remove active weather layer
     */
    removeWeatherLayer() {
        if (this.activeWeatherLayer) {
            const layerData = this.weatherLayers[this.activeWeatherLayer];

            // Handle animated precipitation layer
            if (this.activeWeatherLayer === 'precipitation' && Array.isArray(layerData)) {
                this.stopRainAnimation();
                layerData.forEach(frame => {
                    if (frame.layer) {
                        this.map.removeLayer(frame.layer);
                    }
                });
                this.rainAnimationFrames = [];
            }
            // Handle regular layers
            else if (layerData) {
                this.map.removeLayer(layerData);
            }

            this.weatherLayers[this.activeWeatherLayer] = null;
            console.log(`🗑️ Removed ${this.activeWeatherLayer} layer`);

            this.activeWeatherLayer = null;

            // Dispatch event
            document.dispatchEvent(new CustomEvent('weatherLayerChanged', {
                detail: { layerType: null }
            }));
        }
    }

    /**
     * Toggle weather layer
     * @param {string} layerType - Type of layer
     */
    toggleWeatherLayer(layerType) {
        if (this.activeWeatherLayer === layerType) {
            this.removeWeatherLayer();
        } else {
            this.addWeatherLayer(layerType);
        }
    }

    /**
     * Fly to location
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {number} zoom - Zoom level
     */
    flyTo(lat, lon, zoom = 10) {
        if (this.map) {
            this.map.flyTo([lat, lon], zoom, {
                animate: true,
                duration: 1.5
            });
        }
    }

    /**
     * Center on current location
     */
    centerOnCurrent() {
        if (this.currentMarker && this.map) {
            const latLng = this.currentMarker.getLatLng();
            this.map.setView(latLng, 10, {
                animate: true,
                duration: 1
            });
        }
    }

    /**
     * Fit bounds to show all markers
     */
    fitAllMarkers() {
        const markers = [];

        if (this.currentMarker) {
            markers.push(this.currentMarker);
        }

        markers.push(...this.favoriteMarkers);

        if (markers.length > 0) {
            const group = L.featureGroup(markers);
            this.map.fitBounds(group.getBounds(), {
                padding: [50, 50],
                maxZoom: 10
            });
        }
    }

    /**
     * Toggle fullscreen
     */
    toggleFullscreen() {
        if (this.mapContainer) {
            if (!document.fullscreenElement) {
                this.mapContainer.requestFullscreen();
            } else {
                document.exitFullscreen();
            }
        }
    }

    /**
     * Invalidate map size (call after resize)
     */
    invalidateSize() {
        if (this.map) {
            setTimeout(() => {
                this.map.invalidateSize();
            }, 100);
        }
    }

    /**
     * Destroy map instance
     */
    destroy() {
        if (this.map) {
            this.map.remove();
            this.map = null;
            this.isInitialized = false;
            console.log('🗺️ MapManager destroyed');
        }
    }
}

export default MapManager;
