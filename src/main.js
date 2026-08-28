const API_KEY = '835712a20e9cce250ec85541c925dfc2';
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';

const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const messageDiv = document.getElementById('message');
const weatherCard = document.getElementById('weather-card');
const historyList = document.getElementById('history-list');
const forecastList = document.getElementById('forecast-list');
const forecastPanel = document.querySelector('.forecast-panel');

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
const sunriseEl = document.getElementById('sunrise');
const sunsetEl = document.getElementById('sunset');

let history = JSON.parse(localStorage.getItem('weatherHistory')) || [];

function toggleForecastPanel(show) {
  if (!forecastPanel) return;
  forecastPanel.classList.toggle('hidden', !show);
}

function applyThemeByWeather(iconCode) {
  const isNight = iconCode && iconCode.endsWith('n');
  document.body.classList.toggle('theme-night', isNight);
  document.body.classList.toggle('theme-day', !isNight);
}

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

function updateUI(data, forecastData) {
  const { name, sys, main, weather, wind } = data;
  const timezone = forecastData?.city?.timezone ?? 0;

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
  sunriseEl.textContent = formatHour(sys.sunrise, timezone);
  sunsetEl.textContent = formatHour(sys.sunset, timezone);

  applyThemeByWeather(weather[0].icon);
  renderForecast(forecastData);
}

function formatHour(timestamp, timezone) {
  const cityDate = new Date((timestamp + timezone) * 1000);

  return new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(cityDate);
}

function renderForecast(forecastData) {
  if (!forecastData || !forecastData.list || forecastData.list.length === 0) {
    forecastList.innerHTML = '';
    toggleForecastPanel(false);
    return;
  }

  const timezone = forecastData.city?.timezone ?? 0;
  const groupedDays = new Map();

  forecastData.list.forEach((item) => {
    const cityDate = new Date((item.dt + timezone) * 1000);
    const dateKey = cityDate.toISOString().slice(0, 10);

    if (!groupedDays.has(dateKey)) {
      groupedDays.set(dateKey, []);
    }

    groupedDays.get(dateKey).push(item);
  });

  const dailyForecast = [...groupedDays.values()].slice(0, 7).map((items) => {
    const temps = items.map((item) => item.main.temp);
    const firstItem = items[0];
    const cityDate = new Date((firstItem.dt + timezone) * 1000);

    return {
      label: new Intl.DateTimeFormat('es-ES', {
        weekday: 'short',
        timeZone: 'UTC'
      }).format(cityDate),
      icon: getEmoji(firstItem.weather[0].icon),
      description: firstItem.weather[0].description,
      max: Math.round(Math.max(...temps)),
      min: Math.round(Math.min(...temps))
    };
  });

  forecastList.innerHTML = dailyForecast.map((day) => `
    <li class="forecast-item">
      <span class="forecast-day">${day.label}</span>
      <span class="forecast-icon" aria-label="${day.description}">${day.icon}</span>
      <div class="forecast-temp">
        <strong>${day.max}°</strong>
        <span>${day.min}°</span>
      </div>
    </li>
  `).join('');

  toggleForecastPanel(true);
}

function getEmoji(iconCode) {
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

function addToHistory(city) {
  const formatted = city.trim().toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase());

  history = history.filter((item) => item.toLowerCase() !== formatted.toLowerCase());
  history.unshift(formatted);
  if (history.length > 5) history.pop();

  localStorage.setItem('weatherHistory', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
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
  if (e.key === 'Enter') {
    searchBtn.click();
  }
});

renderHistory();
toggleForecastPanel(false);
document.body.classList.add('theme-day');

if (history.length > 0) {
  cityInput.value = history[0];
  getWeather(history[0]);
}

// 🌍 Geolocalización automática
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