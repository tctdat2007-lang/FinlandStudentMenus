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

// Keep previously shared SousLab links working after making it the homepage.
app.get('/souslab.html', (_req, res) => {
  res.redirect(302, '/');
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
