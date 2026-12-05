// Uses Open-Meteo (free, no API key): geocoding + current weather + 3-day forecast.
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

class AppError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function getJson(url) {
  let res;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': 'weather-station-app/1.0' },
      signal: AbortSignal.timeout(10000)
    });
  } catch (e) {
    console.error('Fetch failed:', url, e.cause || e);
    throw new AppError('The weather service is unreachable right now. Please try again.', 502);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error('Weather API error', res.status, url, text.slice(0, 300));
    throw new AppError(`The weather service returned an error (HTTP ${res.status}). Please try again.`, 502);
  }
  return res.json();
}

// WMO weather code -> label + Font Awesome icon
function describe(code, isDay = 1) {
  if (code === 0) return isDay ? { label: 'Clear sky', icon: 'fa-sun' } : { label: 'Clear night', icon: 'fa-moon' };
  if (code === 1) return { label: 'Mainly clear', icon: isDay ? 'fa-cloud-sun' : 'fa-cloud-moon' };
  if (code === 2) return { label: 'Partly cloudy', icon: isDay ? 'fa-cloud-sun' : 'fa-cloud-moon' };
  if (code === 3) return { label: 'Overcast', icon: 'fa-cloud' };
  if (code === 45 || code === 48) return { label: 'Fog', icon: 'fa-smog' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: 'fa-cloud-rain' };
  if (code >= 61 && code <= 67) return { label: 'Rain', icon: 'fa-cloud-showers-heavy' };
  if (code >= 71 && code <= 77) return { label: 'Snow', icon: 'fa-snowflake' };
  if (code >= 80 && code <= 82) return { label: 'Rain showers', icon: 'fa-cloud-showers-heavy' };
  if (code === 85 || code === 86) return { label: 'Snow showers', icon: 'fa-snowflake' };
  if (code >= 95) return { label: 'Thunderstorm', icon: 'fa-bolt' };
  return { label: 'Unknown', icon: 'fa-cloud' };
}

const compass = deg => ['N','NE','E','SE','S','SW','W','NW'][Math.round(deg / 45) % 8];

async function getWeather(city) {
  const key = city.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < CACHE_MS) return hit.data;

  const geo = await getJson(`${GEO_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
  if (!geo.results || !geo.results.length)
    throw new AppError(`Sorry, we couldn't find a city named "${city}". Check the spelling and try again.`, 404);
  const place = geo.results[0];

  const params = new URLSearchParams({
    latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: 3,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  });
  const f = await getJson(`${FORECAST_URL}?${params}`);
  const c = f.current, d = f.daily;
  const cond = describe(c.weather_code, c.is_day);

  const data = {
    city: place.name,
    region: [place.admin1, place.country].filter(Boolean).join(', '),
    time: c.time.replace('T', ' '),
    temperature: Math.round(c.temperature_2m),
    feelsLike: Math.round(c.apparent_temperature),
    humidity: c.relative_humidity_2m,
    pressure: Math.round(c.pressure_msl),
    windSpeed: Math.round(c.wind_speed_10m),
    windDir: compass(c.wind_direction_10m),
    precipitation: c.precipitation,
    condition: cond.label,
    icon: cond.icon,
    forecast: d.time.map((t, i) => ({
      day: i === 0 ? 'Today' : new Date(t).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }),
      icon: describe(d.weather_code[i]).icon,
      max: Math.round(d.temperature_2m_max[i]),
      min: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max[i]
    }))
  };
  cache.set(key, { time: Date.now(), data });
  return data;
}

module.exports = { getWeather, AppError };
