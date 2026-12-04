const express = require('express');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;
const SOUSLAB_URL = 'https://api.souslab.site/v1';

app.use(express.static(path.join(__dirname, 'public')));

// Keep recently requested menus in memory to save SousLab API quota.
const menuCache = new Map();
const MENU_CACHE_TIME = 15 * 60 * 1000;

const getSousLabData = async (endpoint, params = new URLSearchParams()) => {
  if (!process.env.SOUSLAB_API_KEY) {
    throw new Error('SOUSLAB_API_KEY is missing from .env');
  }

  const url = new URL(SOUSLAB_URL + endpoint);
  url.search = params.toString();

  const response = await fetch(url, {
    headers: {
      'X-API-Key': process.env.SOUSLAB_API_KEY,
      Accept: 'application/json',
    },
  });

  const result = await response.json();

  if (!response.ok) {
    const error = new Error(result.error?.message || 'SousLab request failed');
    error.apiStatus = response.status;
    throw error;
  }

  return result;
};

const sendApiError = (res, error) => {
  console.error(error.message);
  if (error.apiStatus === 400 || error.apiStatus === 404 || error.apiStatus === 429) {
    return res.status(error.apiStatus).json({message: error.message});
  }
  if (error.apiStatus === 401) {
    return res.status(502).json({message: 'SousLab API key was rejected. Check the server configuration.'});
  }
  return res.status(502).json({message: 'Could not get data from SousLab. Please try again.'});
};

// Search restaurants by name, US state, city, and cuisine.
app.get('/api/restaurants', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const state = String(req.query.state || '').trim().toUpperCase();
  const city = String(req.query.city || '').trim();
  const cuisine = String(req.query.cuisine || '').trim();
  const cursor = String(req.query.cursor || '').trim();
  const limit = 6;

  if (state && !/^[A-Z]{2}$/.test(state)) {
    return res.status(400).json({message: 'State must be a two-letter US code, such as CO or NY.'});
  }

  const params = new URLSearchParams({limit: String(limit)});
  if (q) params.set('q', q);
  if (state) params.set('state', state);
  if (city) params.set('city', city);
  if (cuisine) params.set('cuisine', cuisine);
  if (cursor) params.set('cursor', cursor);

  try {
    const result = await getSousLabData('/restaurants', params);
    res.json({
      data: result.data || [],
      next_cursor: result.next_cursor || null,
      total: result.total ?? null,
      total_is_lower_bound: result.total_is_lower_bound || false,
    });
  } catch (error) {
    sendApiError(res, error);
  }
});

// Get one restaurant's menu without sending the API key to the browser.
app.get('/api/restaurants/:id/menu', async (req, res) => {
  const id = req.params.id;

  if (!/^[A-Za-z0-9]{26}$/.test(id)) {
    return res.status(400).json({message: 'Please provide a valid restaurant ID.'});
  }

  const cached = menuCache.get(id);
  if (cached && Date.now() - cached.savedAt < MENU_CACHE_TIME) {
    return res.json(cached.data);
  }

  try {
    const result = await getSousLabData(`/restaurants/${encodeURIComponent(id)}/menu`);
    menuCache.set(id, {data: result, savedAt: Date.now()});

    // Only keep a small number of menus in memory.
    if (menuCache.size > 20) {
      menuCache.delete(menuCache.keys().next().value);
    }

    res.json(result);
  } catch (error) {
    sendApiError(res, error);
  }
});


// FINLAND ASSIGNMENT: Real daily and weekly student-restaurant menus from Sodexo.
// Restaurant numbers and endpoints are published on sodexo.fi.
const FINLAND_RESTAURANTS = [
  {
    id: '158', name: 'Metropolia Myllypuro', city: 'Helsinki',
    address: 'Myllypurontie 1, 00920 Helsinki',
    sourceUrl: 'https://www.sodexo.fi/ravintolat/metropolia-myllypuro',
  },
  {
    id: '152', name: 'Metropolia Myyrmäki', city: 'Vantaa',
    address: 'Leiritie 1, 01600 Vantaa',
    sourceUrl: 'https://www.sodexo.fi/ravintolat/metropolia-myyrmaki',
  },
  {
    id: '102', name: 'Flavoria Medisiina D', city: 'Turku',
    address: 'Kiinamyllynkatu 10 D, 20520 Turku',
    sourceUrl: 'https://www.sodexo.fi/ravintolat/flavoria-medisiina-d',
  },
    {
        id: '6754',
        name: 'Restaurant Aalto Tietotekniikantalo',
        city: 'Espoo',
        address: 'Konemiehentie 2, 02150 Espoo',
        sourceUrl: 'https://www.sodexo.fi/en/restaurants/restaurant-aalto-tietotekniikantalo',
    },

];

const finlandCache = new Map();
const FINLAND_CACHE_MS = 5 * 60 * 1000;

// Date in Finland is not always the same as date in Vietnam.
const getFinlandToday = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};

const isValidDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

// Sodexo stores dishes inside a 'courses' object instead of an array.
const formatCourses = (courses) => Object.values(courses || {}).map((course) => ({
  name: (course.title_en || course.title_fi || 'Unnamed dish').trim(),
  nameFi: (course.title_fi || '').trim(),
  category: course.category || 'Lunch',
  price: course.price || '',
  dietCodes: course.dietcodes || course.properties || '',
  allergens: course.additionalDietInfo?.allergens_en || '',
}));

const weekDays = {
  Maanantai: 'Monday', Tiistai: 'Tuesday', Keskiviikko: 'Wednesday',
  Torstai: 'Thursday', Perjantai: 'Friday', Lauantai: 'Saturday',
  Sunnuntai: 'Sunday',
};

const getSodexoJson = async (url) => {
  const response = await fetch(url, {
    headers: {Accept: 'application/json'},
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Sodexo returned HTTP ${response.status}`);
  const json = await response.json();
  if (!json || typeof json !== 'object') throw new Error('Invalid menu response');
  return json;
};

app.get('/api/finland/restaurants', (req, res) => {
  res.json({data: FINLAND_RESTAURANTS});
});

app.get('/api/finland/restaurants/:id/menu', async (req, res) => {
  const restaurant = FINLAND_RESTAURANTS.find((item) => item.id === req.params.id);
  if (!restaurant) return res.status(404).json({message: 'Restaurant not found'});

  const view = req.query.view === 'weekly' ? 'weekly' : req.query.view === 'daily' ? 'daily' : null;
  if (!view) return res.status(400).json({message: 'View must be daily or weekly'});

  const date = String(req.query.date || getFinlandToday());
  if (view === 'daily' && !isValidDate(date)) {
    return res.status(400).json({message: 'Date must be YYYY-MM-DD'});
  }

  const key = `${restaurant.id}:${view}:${view === 'daily' ? date : 'current'}`;
  const cached = finlandCache.get(key);
  if (cached && Date.now() - cached.time < FINLAND_CACHE_MS) {
    return res.json(cached.value);
  }

  const source = view === 'daily'
    ? `https://www.sodexo.fi/ruokalistat/output/daily_json/${restaurant.id}/${date}`
    : `https://www.sodexo.fi/ruokalistat/output/weekly_json/${restaurant.id}`;

  try {
    const raw = await getSodexoJson(source);
    let days;
    if (view === 'daily') {
      days = [{label: date, date, items: formatCourses(raw.courses)}];
    } else {
      days = (raw.mealdates || []).map((day) => ({
        label: weekDays[day.date] || day.date || 'Day',
        items: formatCourses(day.courses),
      }));
    }

    const value = {
      restaurant: restaurant.name,
      view,
      date: view === 'daily' ? date : null,
      timeperiod: view === 'weekly' ? raw.timeperiod || '' : '',
      days,
      source,
    };

    finlandCache.set(key, {time: Date.now(), value});
    if (finlandCache.size > 30) finlandCache.delete(finlandCache.keys().next().value);
    res.json(value);
  } catch (error) {
    console.error('Finland menu error:', error.message);
    res.status(502).json({message: 'The restaurant menu is temporarily unavailable. Please try again later.'});
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
