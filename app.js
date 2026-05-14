const LAT = 53.4084;
const LON = -2.9916;
const API = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m,wind_gusts_10m&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,rain,weather_code,wind_speed_10m,wind_gusts_10m,relative_humidity_2m,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max&timezone=Europe%2FLondon&forecast_days=3`;

const el = id => document.getElementById(id);

const weatherMap = {
  0: ['☀️', 'Sunny'], 1: ['🌤️', 'Mostly sunny'], 2: ['⛅', 'Partly cloudy'], 3: ['☁️', 'Cloudy'],
  45: ['🌫️', 'Foggy'], 48: ['🌫️', 'Foggy'], 51: ['🌦️', 'Light drizzle'], 53: ['🌦️', 'Drizzle'], 55: ['🌧️', 'Heavy drizzle'],
  61: ['🌧️', 'Light rain'], 63: ['🌧️', 'Rain'], 65: ['🌧️', 'Heavy rain'], 66: ['🌧️', 'Freezing rain'], 67: ['🌧️', 'Freezing rain'],
  71: ['🌨️', 'Light snow'], 73: ['🌨️', 'Snow'], 75: ['❄️', 'Heavy snow'], 80: ['🌦️', 'Showers'], 81: ['🌧️', 'Showers'], 82: ['⛈️', 'Heavy showers'],
  95: ['⛈️', 'Thunder'], 96: ['⛈️', 'Thunder'], 99: ['⛈️', 'Thunder']
};

function iconFor(code) { return weatherMap[code] || ['🌦️', 'Mixed']; }
function round(n) { return Math.round(Number(n)); }
function hourLabel(iso) { return new Date(iso).toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit'}); }

function scoreLabel(score) {
  if (score >= 80) return 'Excellent';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Maybe';
  return 'Poor';
}

function setLoading(isLoading) {
  el('refreshBtn').textContent = isLoading ? '…' : '↻';
  el('refreshBtn').disabled = isLoading;
}

function getNextHours(data, count = 12) {
  const now = Date.now();
  const times = data.hourly.time;
  let start = times.findIndex(t => new Date(t).getTime() >= now - 30 * 60 * 1000);
  if (start < 0) start = 0;
  return Array.from({length: count}, (_, i) => start + i).filter(i => i < times.length);
}

function buildAdvice(data) {
  const idxs = getNextHours(data, 12);
  const rainMax = Math.max(...idxs.map(i => data.hourly.precipitation_probability[i] ?? 0));
  const precipMax = Math.max(...idxs.map(i => data.hourly.precipitation[i] ?? 0));
  const windMax = Math.max(...idxs.map(i => data.hourly.wind_gusts_10m[i] ?? 0));
  const tempAvg = idxs.reduce((s,i) => s + data.hourly.temperature_2m[i], 0) / idxs.length;
  const rainSoonIndex = idxs.find(i => (data.hourly.precipitation_probability[i] ?? 0) >= 50 || (data.hourly.precipitation[i] ?? 0) > 0.2);
  const rainSoon = rainSoonIndex !== undefined ? hourLabel(data.hourly.time[rainSoonIndex]) : null;

  const coat = tempAvg < 12 || windMax > 28 || rainMax >= 45;
  const umbrella = rainMax >= 45 || precipMax > 0.3;
  const car = scoreLabel(100 - rainMax - (precipMax * 22) - Math.max(0, windMax - 25));
  const grass = scoreLabel(95 - rainMax - (precipMax * 25) - Math.max(0, windMax - 22));
  const drying = scoreLabel(70 - rainMax + Math.min(windMax, 20) + Math.max(0, tempAvg - 12));
  const walk = scoreLabel(90 - rainMax - Math.max(0, windMax - 25) - (precipMax * 16));

  return { rainMax, precipMax, windMax, coat, umbrella, car, grass, drying, walk, rainSoon };
}

function updateUI(data) {
  const c = data.current;
  const [icon, condition] = iconFor(c.weather_code);
  const advice = buildAdvice(data);
  const rainRisk = round(advice.rainMax);

  el('weatherIcon').textContent = icon;
  el('condition').textContent = condition;
  el('temp').textContent = round(c.temperature_2m);
  el('feels').textContent = `Feels like ${round(c.apparent_temperature)}°C`;
  el('rainChance').textContent = `${rainRisk}%`;
  el('wind').textContent = `${round(c.wind_speed_10m)} mph`;
  el('gusts').textContent = `${round(c.wind_gusts_10m)} mph`;
  el('humidity').textContent = `${round(c.relative_humidity_2m)}%`;

  const nextIdxs = getNextHours(data, 12);
  const uvMax = Math.max(...nextIdxs.map(i => data.hourly.uv_index[i] ?? 0));
  el('uv').textContent = round(uvMax);

  if (rainRisk >= 70) {
    el('summary').textContent = advice.rainSoon ? `Rain likely from around ${advice.rainSoon}. Take a coat, la.` : 'Rain likely today. Take a coat, la.';
  } else if (rainRisk >= 40) {
    el('summary').textContent = advice.rainSoon ? `Showers possible from around ${advice.rainSoon}.` : 'Showers possible. Keep an eye on it.';
  } else {
    el('summary').textContent = 'Looks mostly dry. Scouse Sky approves.';
  }

  el('coatAdvice').textContent = advice.coat ? '🧥 Coat: YES' : '🧥 Coat: NO';
  el('umbrellaAdvice').textContent = advice.umbrella ? '☂️ Umbrella: YES' : '☂️ Umbrella: NO';
  el('carScore').textContent = advice.car;
  el('grassScore').textContent = advice.grass;
  el('dryingScore').textContent = advice.drying;
  el('walkScore').textContent = advice.walk;

  el('hourly').innerHTML = nextIdxs.map(i => {
    const [hIcon] = iconFor(data.hourly.weather_code[i]);
    return `<div class="hour">
      <div class="time">${hourLabel(data.hourly.time[i])}</div>
      <div class="icon">${hIcon}</div>
      <div class="h-temp">${round(data.hourly.temperature_2m[i])}°</div>
      <div class="h-rain">${round(data.hourly.precipitation_probability[i] ?? 0)}% rain</div>
    </div>`;
  }).join('');

  el('updated').textContent = `Last updated: ${new Date().toLocaleString('en-GB')}`;
}

async function loadWeather() {
  setLoading(true);
  try {
    const res = await fetch(API, { cache: 'no-store' });
    if (!res.ok) throw new Error('Weather data failed');
    const data = await res.json();
    localStorage.setItem('scouseSkyLastForecast', JSON.stringify({ data, saved: Date.now() }));
    updateUI(data);
  } catch (err) {
    const cached = localStorage.getItem('scouseSkyLastForecast');
    if (cached) {
      updateUI(JSON.parse(cached).data);
      el('summary').textContent = 'Showing saved forecast. Internet looks a bit dodgy.';
    } else {
      el('condition').textContent = 'Forecast unavailable';
      el('summary').textContent = 'Could not load weather data. Try refresh.';
    }
  } finally {
    setLoading(false);
  }
}

el('refreshBtn').addEventListener('click', loadWeather);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
loadWeather();
