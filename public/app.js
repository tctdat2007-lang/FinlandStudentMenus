'use strict';

const restaurantList = document.querySelector('#restaurant-list');
const statusText = document.querySelector('#status');
const searchForm = document.querySelector('#search-form');
const searchName = document.querySelector('#search-name');
const searchState = document.querySelector('#search-state');
const searchCity = document.querySelector('#search-city');
const searchCuisine = document.querySelector('#search-cuisine');
const resetButton = document.querySelector('#reset-search');
const loadMoreButton = document.querySelector('#load-more');
const favoritesButton = document.querySelector('#show-favorites');
const favoriteCount = document.querySelector('#favorite-count');
const menusOnlyCheckbox = document.querySelector('#menus-only');
const findNearestButton = document.querySelector('#find-nearest');
const clearLocationButton = document.querySelector('#clear-location');
const locationStatus = document.querySelector('#location-status');

const menuDialog = document.querySelector('#menu-dialog');
const menuDialogTitle = document.querySelector('#menu-dialog-title');
const menuDialogLocation = document.querySelector('#menu-dialog-location');
const menuDialogBody = document.querySelector('#menu-dialog-body');
const mapDialog = document.querySelector('#map-dialog');
const mapDialogTitle = document.querySelector('#map-dialog-title');
const mapDialogLocation = document.querySelector('#map-dialog-location');
const mapFrame = document.querySelector('#map-frame');
const mapExternalLink = document.querySelector('#map-external-link');
const mapOpenStreetMapLink = document.querySelector('#map-openstreetmap-link');

const FAVORITES_KEY = 'souslab.favoriteRestaurants.v1';
const MAX_FAVORITES = 150;

let currentFilters = {state: 'CO', city: 'Denver'};
let nextCursor = null;
let totalMatches = null;
let totalIsLowerBound = false;
let requestNumber = 0;
let menuRequestNumber = 0;
let isLoading = false;
let favoritesView = false;
let menusOnly = false;
let userCoordinates = null; // Only held in this browser tab; never sent to our server.
let nearestId = null;
let searchResults = [];
const menuCache = new Map();

// Save enough public restaurant information to show favorites after a page reload.
const snapshotRestaurant = (restaurant) => ({
  restaurant_id: String(restaurant.restaurant_id || ''),
  name: restaurant.name || 'Unnamed restaurant',
  street: restaurant.street || '',
  city: restaurant.city || '',
  state_code: restaurant.state_code || '',
  cuisine_primary: restaurant.cuisine_primary || '',
  item_count: restaurant.item_count ?? null,
  location: restaurant.location &&
    Number.isFinite(Number(restaurant.location.lat)) &&
    Number.isFinite(Number(restaurant.location.lng))
      ? {lat: Number(restaurant.location.lat), lng: Number(restaurant.location.lng)}
      : null,
});

const loadFavorites = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    if (!Array.isArray(saved)) return new Map();
    const valid = saved
      .filter((restaurant) => restaurant && typeof restaurant.restaurant_id === 'string' && restaurant.restaurant_id)
      .slice(0, MAX_FAVORITES)
      .map((restaurant) => snapshotRestaurant(restaurant));
    return new Map(valid.map((restaurant) => [restaurant.restaurant_id, restaurant]));
  } catch (_error) {
    return new Map(); // Some browsers block localStorage; favorites still work until reload.
  }
};

const favorites = loadFavorites();

const saveFavorites = () => {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites.values()]));
  } catch (_error) {
    // The current session still works if browser storage is disabled or full.
  }
};

const restaurantAddress = (restaurant) =>
  [restaurant.street, restaurant.city, restaurant.state_code]
    .filter(Boolean)
    .join(', ') || 'Address unavailable';

const getCoordinates = (restaurant) => {
  const lat = Number(restaurant.location?.lat);
  const lng = Number(restaurant.location?.lng);
  if (!restaurant.location || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -85 || lat > 85 || lng < -180 || lng > 180) return null;
  return {lat, lng};
};

// Great-circle distance in kilometers. Used only for currently loaded restaurant cards.
const distanceInKm = (origin, destination) => {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const dLat = toRadians(destination.lat - origin.lat);
  const dLng = toRadians(destination.lng - origin.lng);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(origin.lat)) * Math.cos(toRadians(destination.lat)) *
    Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
};

const visibleRestaurants = () => {
  const results = favoritesView ? [...favorites.values()] : searchResults;
  return menusOnly ? results.filter((restaurant) => Number(restaurant.item_count) > 0) : results;
};

const updateNearest = (visible) => {
  nearestId = null;
  if (!userCoordinates) return;

  let best = Infinity;
  visible.forEach((restaurant) => {
    const coordinates = getCoordinates(restaurant);
    if (!coordinates) return;
    const distance = distanceInKm(userCoordinates, coordinates);
    if (distance < best) {
      best = distance;
      nearestId = String(restaurant.restaurant_id);
    }
  });
};

const setLocationMessage = (message) => {
  locationStatus.textContent = message;
  locationStatus.hidden = !message;
};

const makeButton = (text, className, onClick) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
};

const updateFavoriteCount = () => {
  favoriteCount.textContent = `(${favorites.size})`;
  favoritesButton.setAttribute('aria-pressed', String(favoritesView));
  favoritesButton.classList.toggle('active', favoritesView);
};

const updateStatus = () => {
  if (favoritesView) {
    if (menusOnly) {
      statusText.textContent = `${visibleRestaurants().length} saved restaurant(s) with menus from ${favorites.size} favorites`;
      return;
    }
    statusText.textContent = favorites.size
      ? `${favorites.size} saved restaurant${favorites.size === 1 ? '' : 's'}`
      : 'No favorites yet. Search restaurants and click “Save” to add one.';
    return;
  }
  if (isLoading) return; // Loading/error messages are set by loadRestaurants.
  if (menusOnly) {
    statusText.textContent = `Showing ${visibleRestaurants().length} with menus among ${searchResults.length} loaded restaurants`;
    return;
  }
  if (!searchResults.length) {
    statusText.textContent = 'No restaurants found. Try different search filters.';
  } else if (typeof totalMatches === 'number') {
    const totalText = totalIsLowerBound
      ? `${totalMatches.toLocaleString()}+`
      : totalMatches.toLocaleString();
    statusText.textContent = `Showing ${searchResults.length} of ${totalText} restaurants`;
  } else {
    statusText.textContent = `${searchResults.length} restaurants shown`;
  }
};

const updateLoadMoreButton = () => {
  loadMoreButton.hidden = favoritesView || !nextCursor;
  loadMoreButton.disabled = isLoading;
};

const toggleFavorite = (restaurant) => {
  const id = String(restaurant.restaurant_id || '');
  if (!id) return;

  if (favorites.has(id)) {
    favorites.delete(id);
  } else {
    if (favorites.size >= MAX_FAVORITES) {
      statusText.textContent = `You can save up to ${MAX_FAVORITES} favorite restaurants.`;
      return;
    }
    favorites.set(id, snapshotRestaurant(restaurant));
  }
  saveFavorites();
  renderRestaurants();
};

// Render one list item. No untrusted API text is inserted as HTML.
const createRestaurantCard = (restaurant) => {
  const card = document.createElement('li');
  card.className = 'restaurant-card';

  const header = document.createElement('div');
  header.className = 'card-header';

  const name = document.createElement('h3');
  name.textContent = restaurant.name || 'Unnamed restaurant';
  header.appendChild(name);

  const id = String(restaurant.restaurant_id || '');
  const saved = favorites.has(id);
  if (nearestId && nearestId === id) {
    card.classList.add('closest-card');
    const closestBadge = document.createElement('span');
    closestBadge.className = 'closest-badge';
    closestBadge.textContent = 'Nearest among shown results';
    card.appendChild(closestBadge);
  }
  const favorite = makeButton(
    saved ? '♥ Saved' : '♡ Save',
    `favorite-button${saved ? ' is-saved' : ''}`,
    () => toggleFavorite(restaurant),
  );
  favorite.setAttribute('aria-pressed', String(saved));
  favorite.setAttribute('aria-label', `${saved ? 'Remove' : 'Save'} ${name.textContent} ${saved ? 'from' : 'to'} favorites`);
  favorite.disabled = !id;
  header.appendChild(favorite);

  const address = document.createElement('p');
  address.className = 'restaurant-address';
  address.textContent = restaurantAddress(restaurant);

  const cuisine = document.createElement('p');
  cuisine.className = 'restaurant-cuisine';
  cuisine.textContent = `Cuisine: ${restaurant.cuisine_primary || 'Not available'}`;

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const menuButton = makeButton('View Menu', 'menu-button', () => openMenu(restaurant));
  if (!id || restaurant.item_count === 0) {
    menuButton.textContent = 'No menu available';
    menuButton.disabled = true;
  }
  actions.appendChild(menuButton);

  const coordinates = getCoordinates(restaurant);
  const mapButton = makeButton('View Map', 'map-button', () => openMap(restaurant));
  if (!coordinates) {
    mapButton.disabled = true;
    mapButton.title = 'Location is unavailable for this restaurant';
  }
  actions.appendChild(mapButton);

  if (userCoordinates && getCoordinates(restaurant)) {
    const distance = document.createElement('p');
    distance.className = 'distance-text';
    distance.textContent = `Approx. ${Math.round(distanceInKm(userCoordinates, getCoordinates(restaurant))).toLocaleString()} km from you`;
    card.append(header, address, cuisine, distance, actions);
  } else {
    card.append(header, address, cuisine, actions);
  }
  return card;
};

const renderRestaurants = () => {
  const displayed = visibleRestaurants();
  updateNearest(displayed);
  restaurantList.replaceChildren(...displayed.map(createRestaurantCard));
  if (userCoordinates) {
    setLocationMessage(nearestId
      ? 'Highlighted the nearest restaurant among the results currently shown (not the entire US database). Your location stays in this browser tab.'
      : 'No usable coordinates in the displayed results. Try changing filters or loading more restaurants.');
  }
  updateFavoriteCount();
  updateLoadMoreButton();
  updateStatus();
};

const showFavorites = () => {
  favoritesView = !favoritesView;
  renderRestaurants();
};

const createText = (tag, className, content) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = content;
  return element;
};

// Display a wide, scrollable menu dialog instead of squeezing it into a card.
const renderMenu = (data) => {
  const menus = Array.isArray(data.menus) ? data.menus : [];
  menuDialogBody.replaceChildren();
  let dishCount = 0;

  menus.forEach((menu) => {
    const menuGroup = document.createElement('section');
    menuGroup.className = 'menu-group';
    menuGroup.appendChild(createText('h3', 'menu-group-title', menu.name || 'Menu'));

    (menu.sections || []).forEach((section) => {
      const sectionGroup = document.createElement('section');
      sectionGroup.className = 'menu-section';
      sectionGroup.appendChild(createText('h4', 'menu-section-title', section.name || 'Other dishes'));

      const list = document.createElement('ul');
      list.className = 'menu-dish-list';

      (section.items || []).forEach((item) => {
        dishCount += 1;
        const row = document.createElement('li');
        row.className = 'menu-item';

        const info = document.createElement('div');
        info.className = 'menu-item-info';
        info.appendChild(createText('strong', 'menu-item-name', item.name || 'Unnamed dish'));
        if (item.description) {
          info.appendChild(createText('p', 'menu-description', item.description));
        }

        const hasPrice = typeof item.price === 'number' && item.price > 0;
        const price = createText(
          'span', 'menu-price',
          hasPrice ? `${item.price.toFixed(2)} ${item.currency || 'USD'}` : 'Price not listed',
        );

        row.append(info, price);
        list.appendChild(row);
      });
      if (list.childElementCount) {
        sectionGroup.appendChild(list);
        menuGroup.appendChild(sectionGroup);
      }
    });
    if (menuGroup.childElementCount > 1) menuDialogBody.appendChild(menuGroup);
  });

  if (!dishCount) menuDialogBody.appendChild(createText('p', 'empty-message', 'No menu available for this restaurant.'));
};

const openMenu = async (restaurant) => {
  const id = String(restaurant.restaurant_id || '');
  if (!id) return;

  const thisRequest = ++menuRequestNumber;
  menuDialogTitle.textContent = restaurant.name || 'Restaurant menu';
  menuDialogLocation.textContent = restaurantAddress(restaurant);
  menuDialogBody.replaceChildren(createText('p', 'loading-message', 'Loading menu...'));
  if (!menuDialog.open) menuDialog.showModal();

  if (menuCache.has(id)) {
    renderMenu(menuCache.get(id));
    return;
  }

  try {
    const response = await fetch(`/api/restaurants/${encodeURIComponent(id)}/menu`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Could not load menu');
    if (thisRequest !== menuRequestNumber || !menuDialog.open) return;
    menuCache.set(id, result);
    if (menuCache.size > 20) menuCache.delete(menuCache.keys().next().value);
    renderMenu(result);
  } catch (error) {
    if (thisRequest !== menuRequestNumber || !menuDialog.open) return;
    const message = createText('p', 'error-message', `Could not load the menu: ${error.message}`);
    const retry = makeButton('Try again', 'secondary-button', () => openMenu(restaurant));
    menuDialogBody.replaceChildren(message, retry);
  }
};

// Embed Google Maps by coordinates, with external map links as a fallback.
// The classic output=embed URL does not require adding a Google Maps API key.
const openMap = (restaurant) => {
  const coordinates = getCoordinates(restaurant);
  if (!coordinates) return;

  const {lat, lng} = coordinates;
  const location = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  const embedUrl = new URL('https://maps.google.com/maps');
  embedUrl.searchParams.set('q', location);
  embedUrl.searchParams.set('z', '16');
  embedUrl.searchParams.set('output', 'embed');

  const googleMapsUrl = new URL('https://www.google.com/maps/search/');
  googleMapsUrl.searchParams.set('api', '1');
  googleMapsUrl.searchParams.set('query', location);

  const openStreetMapUrl = new URL('https://www.openstreetmap.org/');
  openStreetMapUrl.searchParams.set('mlat', String(lat));
  openStreetMapUrl.searchParams.set('mlon', String(lng));
  openStreetMapUrl.hash = `map=16/${lat}/${lng}`;

  mapDialogTitle.textContent = restaurant.name || 'Restaurant location';
  mapDialogLocation.textContent = restaurantAddress(restaurant);
  mapExternalLink.href = googleMapsUrl.toString();
  mapOpenStreetMapLink.href = openStreetMapUrl.toString();
  mapFrame.src = embedUrl.toString();
  if (!mapDialog.open) mapDialog.showModal();
};

const loadRestaurants = async (loadMore = false) => {
  if (loadMore && (isLoading || !nextCursor || favoritesView)) return;

  const thisRequest = ++requestNumber;
  const requestedCursor = loadMore ? nextCursor : null;
  isLoading = true;

  if (!loadMore) {
    favoritesView = false;
    searchResults = [];
    totalMatches = null;
    nextCursor = null;
    restaurantList.replaceChildren();
    updateFavoriteCount();
    statusText.textContent = 'Searching restaurants...';
  } else {
    statusText.textContent = 'Loading more restaurants...';
  }
  updateLoadMoreButton();

  const params = new URLSearchParams(currentFilters);
  if (requestedCursor) params.set('cursor', requestedCursor);

  try {
    const response = await fetch(`/api/restaurants?${params.toString()}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Could not load restaurants');
    if (thisRequest !== requestNumber) return;

    const newRestaurants = Array.isArray(result.data) ? result.data : [];
    // Dedupe IDs when cursor pages overlap.
    const existingIds = new Set(searchResults.map((restaurant) => restaurant.restaurant_id));
    newRestaurants.forEach((restaurant) => {
      if (!existingIds.has(restaurant.restaurant_id)) {
        existingIds.add(restaurant.restaurant_id);
        searchResults.push(restaurant);
      }
    });
    nextCursor = result.next_cursor || null;
    totalMatches = typeof result.total === 'number' ? result.total : null;
    totalIsLowerBound = Boolean(result.total_is_lower_bound);
  } catch (error) {
    if (thisRequest !== requestNumber) return;
    statusText.textContent = `Error: ${error.message}`;
    updateLoadMoreButton();
    return;
  } finally {
    if (thisRequest === requestNumber) {
      isLoading = false;
      updateLoadMoreButton();
    }
  }
  if (thisRequest === requestNumber) renderRestaurants();
};

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  currentFilters = {};
  if (searchName.value.trim()) currentFilters.q = searchName.value.trim();
  if (searchState.value) currentFilters.state = searchState.value;
  if (searchCity.value.trim()) currentFilters.city = searchCity.value.trim();
  if (searchCuisine.value.trim()) currentFilters.cuisine = searchCuisine.value.trim();
  loadRestaurants();
});

searchState.addEventListener('change', () => {
  searchCity.value = '';
});

resetButton.addEventListener('click', () => {
  searchName.value = '';
  searchState.value = 'CO';
  searchCity.value = 'Denver';
  searchCuisine.value = '';
  currentFilters = {state: 'CO', city: 'Denver'};
  loadRestaurants();
});

favoritesButton.addEventListener('click', showFavorites);
menusOnlyCheckbox.addEventListener('change', () => {
  menusOnly = menusOnlyCheckbox.checked;
  renderRestaurants();
});

findNearestButton.addEventListener('click', () => {
  if (!navigator.geolocation) {
    setLocationMessage('Your browser does not support location access.');
    return;
  }
  findNearestButton.disabled = true;
  setLocationMessage('Requesting location permission...');
  navigator.geolocation.getCurrentPosition(
    (position) => {
      findNearestButton.disabled = false;
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        setLocationMessage('No valid location was returned.');
        return;
      }
      userCoordinates = {lat, lng};
      clearLocationButton.hidden = false;
      renderRestaurants();
    },
    () => {
      findNearestButton.disabled = false;
      setLocationMessage('Could not access location. You can still use Search, Favorites and Map.');
    },
    {enableHighAccuracy: false, timeout: 10000, maximumAge: 60000},
  );
});

clearLocationButton.addEventListener('click', () => {
  userCoordinates = null;
  clearLocationButton.hidden = true;
  setLocationMessage('');
  renderRestaurants();
});
loadMoreButton.addEventListener('click', () => loadRestaurants(true));

document.querySelector('#close-menu').addEventListener('click', () => menuDialog.close());
document.querySelector('#close-map').addEventListener('click', () => mapDialog.close());
menuDialog.addEventListener('close', () => { menuRequestNumber += 1; });
mapDialog.addEventListener('close', () => { mapFrame.removeAttribute('src'); });

// Show Denver restaurants when the page opens.
updateFavoriteCount();
loadRestaurants();
