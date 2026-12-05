// Hybrid weather service:
//  1) OpenWeatherMap when OPENWEATHER_API_KEY is set and active
//  2) otherwise (or if it fails) Open-Meteo (no key needed)
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

class AppError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

// ---------------- Open-Meteo ----------------
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const omCache = new Map();


async function omJson(url) {
  let res;
  try { res = await fetch(url, { headers: { 'User-Agent': 'weather-station-app/1.0' }, signal: AbortSignal.timeout(10000) }); }
  catch { throw new AppError('The weather service is unreachable right now. Please try again.', 502); }
  if (!res.ok) throw new AppError('The weather service returned an error. Please try again.', 502);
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

async function getWeatherOM(city) {
  const key = city.toLowerCase();
  const hit = omCache.get(key);
  if (hit && Date.now() - hit.time < CACHE_MS) return hit.data;

  const geo = await omJson(`${GEO_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
  if (!geo.results || !geo.results.length)
    throw new AppError(`Sorry, we couldn't find a city named "${city}". Check the spelling and try again.`, 404);
  const place = geo.results[0];

  const params = new URLSearchParams({
    latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: 3,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  });
  const f = await omJson(`${FORECAST_URL}?${params}`);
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
  omCache.set(key, { time: Date.now(), data });
  return data;
}



// ---------------- OpenWeatherMap ----------------
const BASE = 'https://api.openweathermap.org';


async function owmJson(path, params) {
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) throw new AppError('No OPENWEATHER_API_KEY set.', 500);
  const url = `${BASE}${path}?${new URLSearchParams({ ...params, appid: key })}`;
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  } catch (e) {
    console.error('Fetch failed:', path, e.cause || e);
    throw new AppError('The weather service is unreachable right now. Please try again.', 502);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error('Weather API error', res.status, path, text.slice(0, 300));
    if (res.status === 401)
      throw new AppError('The weather API key is invalid or not active yet (new keys can take up to 2 hours).', 502);
    if (res.status === 429)
      throw new AppError('Too many weather requests. Please wait a minute and try again.', 502);
    throw new AppError(`The weather service returned an error (HTTP ${res.status}).`, 502);
  }
  return res.json();
}

// OpenWeatherMap condition id -> Font Awesome icon
function iconFor(id, isDay = true) {
  if (id === 800) return isDay ? 'fa-sun' : 'fa-moon';
  if (id === 801 || id === 802) return isDay ? 'fa-cloud-sun' : 'fa-cloud-moon';
  if (id >= 803) return 'fa-cloud';
  if (id >= 200 && id < 300) return 'fa-bolt';
  if (id >= 300 && id < 400) return 'fa-cloud-rain';
  if (id >= 500 && id < 600) return 'fa-cloud-showers-heavy';
  if (id >= 600 && id < 700) return 'fa-snowflake';
  if (id >= 700 && id < 800) return 'fa-smog';
  return 'fa-cloud';
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

async function getWeatherOWM(city) {
  const geo = await owmJson('/geo/1.0/direct', { q: city, limit: 1 });
  if (!Array.isArray(geo) || !geo.length)
    throw new AppError(`Sorry, we couldn't find a city named "${city}". Check the spelling and try again.`, 404);
  const place = geo[0];
  const coords = { lat: place.lat, lon: place.lon, units: 'metric' };

  const [cur, fc] = await Promise.all([
    owmJson('/data/2.5/weather', coords),
    owmJson('/data/2.5/forecast', coords)
  ]);

  const offset = cur.timezone || 0;
  const localDate = dt => new Date((dt + offset) * 1000).toISOString();
  const isDay = cur.weather[0].icon.endsWith('d');

  // Group 3-hourly forecast into days (in the city's local time)
  const days = new Map();
  for (const item of fc.list) {
    const day = localDate(item.dt).slice(0, 10);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(item);
  }
  const forecast = [...days.entries()].slice(0, 3).map(([day, items], i) => {
    const mid = items.reduce((a, b) =>
      Math.abs(+localDate(b.dt).slice(11, 13) - 12) < Math.abs(+localDate(a.dt).slice(11, 13) - 12) ? b : a);
    return {
      day: i === 0 ? 'Today' : new Date(day).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }),
      icon: iconFor(mid.weather[0].id),
      max: Math.round(Math.max(...items.map(x => x.main.temp_max))),
      min: Math.round(Math.min(...items.map(x => x.main.temp_min))),
      rain: Math.round(Math.max(...items.map(x => x.pop || 0)) * 100)
    };
  });

  const data = {
    city: place.name,
    region: [place.state, place.country].filter(Boolean).join(', '),
    time: localDate(cur.dt).slice(0, 16).replace('T', ' '),
    temperature: Math.round(cur.main.temp),
    feelsLike: Math.round(cur.main.feels_like),
    humidity: cur.main.humidity,
    pressure: cur.main.pressure,
    windSpeed: Math.round((cur.wind?.speed || 0) * 3.6),
    windDir: compass(cur.wind?.deg || 0),
    precipitation: (cur.rain && (cur.rain['1h'] || cur.rain['3h'])) || 0,
    condition: cap(cur.weather[0].description),
    icon: iconFor(cur.weather[0].id, isDay),
    forecast
  };
  return data;
}



// ---------------- Public function ----------------
async function getWeather(city) {
  const k = city.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.time < CACHE_MS) return hit.data;

  let data;
  if (process.env.OPENWEATHER_API_KEY) {
    try {
      data = await getWeatherOWM(city);
    } catch (err) {
      if (err.status === 404) throw err;               // city really doesn't exist
      console.warn('OpenWeatherMap failed, falling back to Open-Meteo:', err.message);
      data = await getWeatherOM(city);
    }
  } else {
    data = await getWeatherOM(city);
  }
  cache.set(k, { time: Date.now(), data });
  return data;
}

module.exports = { getWeather, AppError };
