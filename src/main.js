// =====================================================
// CONFIGURACIÓN DE LA API Y ACCESO AL DOM
// =====================================================
const API_KEY = '835712a20e9cce250ec85541c925dfc2';
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';

// Elementos principales del formulario y del panel del clima
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const messageDiv = document.getElementById('message');
const weatherCard = document.getElementById('weather-card');
const historyList = document.getElementById('history-list');
const forecastList = document.getElementById('forecast-list');
const forecastPanel = document.querySelector('.forecast-panel');

// Elementos que muestran la información meteorológica actual
const cityNameEl = document.getElementById('city-name');
const countryEl = document.getElementById('country');
const weatherIconEl = document.getElementById('weather-icon');
const temperatureEl = document.getElementById('temperature');
const descriptionEl = document.getElementById('weather-description');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind');
const feelsLikeEl = document.getElementById('feels-like');
const pressureEl = document.getElementById('pressure');
const tempMaxEl = document.getElementById('temp-max');
const tempMinEl = document.getElementById('temp-min');
const chartMaxValueEl = document.getElementById('chart-max-value');
const chartMinValueEl = document.getElementById('chart-min-value');
const chartMaxBarEl = document.getElementById('chart-max-bar');
const chartMinBarEl = document.getElementById('chart-min-bar');
const sunriseEl = document.getElementById('sunrise');
const sunsetEl = document.getElementById('sunset');

// Historial de búsquedas guardado en localStorage
let history = JSON.parse(localStorage.getItem('weatherHistory')) || [];

// =====================================================
// FUNCIONES GENERALES DE UI Y TEMAS
// =====================================================
function toggleForecastPanel(show) {
  // Muestra u oculta el panel de previsión por horas
  if (!forecastPanel) return;
  forecastPanel.classList.toggle('hidden', !show);
}

function applyThemeByWeather(iconCode) {
  // Cambia el fondo según si la condición es de día o de noche
  const isNight = iconCode && iconCode.endsWith('n');
  document.body.classList.toggle('theme-night', isNight);
  document.body.classList.toggle('theme-day', !isNight);
}

// =====================================================
// PETICIONES A LA API DEL CLIMA
// =====================================================
async function getWeather(city) {
  try {
    messageDiv.textContent = 'Buscando el clima...';
    messageDiv.className = 'message loading';

    const weatherUrl = `${BASE_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric&lang=es`;
    const forecastUrl = `${FORECAST_URL}?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric&lang=es&cnt=40`;

    const [weatherResponse, forecastResponse] = await Promise.all([
      fetch(weatherUrl),
      fetch(forecastUrl)
    ]);

    if (!weatherResponse.ok) {
      if (weatherResponse.status === 404) {
        throw new Error('Ciudad no encontrada. Verifica el nombre.');
      } else if (weatherResponse.status === 401) {
        throw new Error('API Key inválida. Revisa tu clave.');
      }
      throw new Error(`Error ${weatherResponse.status}: ${weatherResponse.statusText}`);
    }

    if (!forecastResponse.ok) {
      throw new Error('No se pudo cargar la previsión semanal.');
    }

    const weatherData = await weatherResponse.json();
    const forecastData = await forecastResponse.json();

    updateUI(weatherData, forecastData);
    addToHistory(city);

    messageDiv.className = 'message';
    messageDiv.textContent = '';
    weatherCard.classList.remove('hidden');
  } catch (error) {
    messageDiv.textContent = `❌ ${error.message}`;
    messageDiv.className = 'message error';
    weatherCard.classList.add('hidden');
    toggleForecastPanel(false);
  }
}

// =====================================================
// ACTUALIZACIÓN DE LA INTERFAZ CON LOS DATOS RECIBIDOS
// =====================================================
function updateUI(data, forecastData) {
  const { name, sys, main, weather, wind } = data;
  const timezone = forecastData?.city?.timezone ?? 0;

  // Rellenamos la cabecera y los datos principales del clima actual
  cityNameEl.textContent = name;
  countryEl.textContent = sys.country;
  weatherIconEl.textContent = getEmoji(weather[0].icon);
  temperatureEl.textContent = `${Math.round(main.temp)}°C`;
  descriptionEl.textContent = weather[0].description;
  humidityEl.textContent = `${main.humidity}%`;
  windEl.textContent = `${Math.round(wind.speed * 3.6)} km/h`;
  feelsLikeEl.textContent = `${Math.round(main.feels_like)}°C`;
  pressureEl.textContent = `${main.pressure} hPa`;
  tempMaxEl.textContent = `${Math.round(main.temp_max ?? main.temp)}°C`;
  tempMinEl.textContent = `${Math.round(main.temp_min ?? main.temp)}°C`;
  renderDailyTempChart(main.temp_max ?? main.temp, main.temp_min ?? main.temp);
  sunriseEl.textContent = formatHour(sys.sunrise, timezone);
  sunsetEl.textContent = formatHour(sys.sunset, timezone);

  // Aplicamos el estilo visual según el icono del clima
  applyThemeByWeather(weather[0].icon);
  renderForecast(forecastData);
}

function renderDailyTempChart(maxTemp, minTemp) {
  // Calcula la longitud relativa de las barras para máximo y mínimo del día
  const safeMax = Number.isFinite(maxTemp) ? maxTemp : 25;
  const safeMin = Number.isFinite(minTemp) ? minTemp : 15;
  const minScale = Math.min(safeMin, safeMax) - 5;
  const maxScale = Math.max(safeMin, safeMax) + 5;
  const totalRange = Math.max(maxScale - minScale, 1);

  const maxPercent = ((safeMax - minScale) / totalRange) * 100;
  const minPercent = ((safeMin - minScale) / totalRange) * 100;

  chartMaxValueEl.textContent = `${Math.round(safeMax)}°C`;
  chartMinValueEl.textContent = `${Math.round(safeMin)}°C`;
  chartMaxBarEl.style.width = `${Math.max(12, Math.min(100, maxPercent))}%`;
  chartMinBarEl.style.width = `${Math.max(12, Math.min(100, minPercent))}%`;
}

function formatHour(timestamp, timezone) {
  // Convierte la hora Unix a la hora local de la ciudad
  const cityDate = new Date((timestamp + timezone) * 1000);

  return new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(cityDate);
}

// =====================================================
// PREVISIÓN POR HORAS
// =====================================================
function renderForecast(forecastData) {
  if (!forecastData || !forecastData.list || forecastData.list.length === 0) {
    forecastList.innerHTML = '';
    toggleForecastPanel(false);
    return;
  }

  const timezone = forecastData.city?.timezone ?? 0;
  const nowUnix = Math.floor(Date.now() / 1000);

  const hourlyForecast = forecastData.list
    .filter((item) => item.dt >= nowUnix)
    .slice(0, 12)
    .map((item) => {
      const cityDate = new Date((item.dt + timezone) * 1000);
      return {
        time: new Intl.DateTimeFormat('es-ES', {
          hour: 'numeric',
          timeZone: 'UTC'
        }).format(cityDate),
        icon: getEmoji(item.weather[0].icon),
        description: item.weather[0].description,
        temp: Math.round(item.main.temp)
      };
    });

  if (hourlyForecast.length === 0) {
    forecastList.innerHTML = '';
    toggleForecastPanel(false);
    return;
  }

  forecastList.innerHTML = hourlyForecast.map((hour) => `
    <li class="forecast-item hourly-item">
      <span class="forecast-day">${hour.time}</span>
      <span class="forecast-icon" aria-label="${hour.description}">${hour.icon}</span>
      <strong class="hourly-temp">${hour.temp}°</strong>
    </li>
  `).join('');

  toggleForecastPanel(true);
}

function getEmoji(iconCode) {
  // Mapea los códigos del icono de OpenWeather con emojis legibles
  const emojis = {
    '01d': '☀️', '01n': '🌙',
    '02d': '⛅', '02n': '☁️',
    '03d': '☁️', '03n': '☁️',
    '04d': '☁️', '04n': '☁️',
    '09d': '🌧️', '09n': '🌧️',
    '10d': '🌦️', '10n': '🌧️',
    '11d': '⛈️', '11n': '⛈️',
    '13d': '❄️', '13n': '❄️',
    '50d': '🌫️', '50n': '🌫️'
  };

  return emojis[iconCode] || '🌡️';
}

// =====================================================
// HISTORIAL DE BÚSQUEDAS
// =====================================================
function addToHistory(city) {
  const formatted = city.trim().toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase());

  history = history.filter((item) => item.toLowerCase() !== formatted.toLowerCase());
  history.unshift(formatted);
  if (history.length > 5) history.pop();

  localStorage.setItem('weatherHistory', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  // Genera la lista de ciudades buscadas recientemente
  historyList.innerHTML = '';
  history.forEach((city) => {
    const li = document.createElement('li');
    li.textContent = city;
    li.addEventListener('click', () => {
      cityInput.value = city;
      getWeather(city);
    });
    historyList.appendChild(li);
  });
}

// =====================================================
// EVENTOS DE BÚSQUEDA Y ENTRADA
// =====================================================
searchBtn.addEventListener('click', () => {
  const city = cityInput.value.trim();
  if (city) {
    getWeather(city);
  } else {
    messageDiv.textContent = '⚠️ Por favor, escribe una ciudad.';
    messageDiv.className = 'message error';
  }
});

cityInput.addEventListener('keypress', (e) => {
  // Permite buscar al pulsar Enter en el campo de texto
  if (e.key === 'Enter') {
    searchBtn.click();
  }
});

// =====================================================
// INICIALIZACIÓN AL CARGAR LA PÁGINA
// =====================================================
renderHistory();
toggleForecastPanel(false);
document.body.classList.add('theme-day');

if (history.length > 0) {
  cityInput.value = history[0];
  getWeather(history[0]);
}

// Geolocalización automática para detectar la ciudad del usuario
function getLocationWeather() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const url = `${BASE_URL}?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=metric&lang=es`;
        
        try {
          const response = await fetch(url);
          const data = await response.json();
          updateUI(data);
          addToHistory(data.name);
          weatherCard.classList.remove('hidden');
          cityInput.value = data.name;
        } catch (error) {
          console.error('Error con geolocalización:', error);
        }
      },
      () => console.log('Geolocalización denegada o no disponible')
    );
  }
}

// Al cargar, si no hay historial, intentar geolocalización
if (history.length === 0) {
  getLocationWeather();
}