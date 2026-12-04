// Finland assignment frontend: vanilla JavaScript (no React or Bootstrap).
const listElement = document.querySelector('#restaurant-list');
const statusElement = document.querySelector('#status');
const searchInput = document.querySelector('#search-name');
const citySelect = document.querySelector('#search-city');
const dateInput = document.querySelector('#menu-date');
const favoritesCheckbox = document.querySelector('#favorites-only');
const filterForm = document.querySelector('#filter-form');

let restaurants = [];
const favoritesKey = 'finland-restaurant-favorites';
let favorites = [];

try {
  const saved = JSON.parse(localStorage.getItem(favoritesKey) || '[]');
  favorites = Array.isArray(saved) ? saved : [];
} catch {
  favorites = [];
}

// Format a date in Finland, even when the computer is in Vietnam.
const todayInFinland = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
};

dateInput.value = todayInFinland();

const createElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

// Build a single dish row from the Sodexo API response.
const createDish = (dish) => {
  const row = createElement('div', 'dish-row');
  const info = createElement('div', 'dish-info');
  info.appendChild(createElement('strong', 'dish-name', dish.name));

  if (dish.nameFi && dish.nameFi.toLowerCase() !== dish.name.toLowerCase()) {
    info.appendChild(createElement('small', 'finnish-name', dish.nameFi));
  }
  if (dish.category) {
    info.appendChild(createElement('small', 'dish-category', dish.category));
  }
  if (dish.dietCodes) {
    info.appendChild(createElement('small', 'diet-codes', `Dietary: ${dish.dietCodes}`));
  }
  if (dish.allergens) {
    info.appendChild(createElement('small', 'allergens', `Allergens: ${dish.allergens}`));
  }

  row.appendChild(info);
  row.appendChild(createElement('span', 'dish-price', dish.price || 'Price not listed'));
  return row;
};

const renderMenu = (container, menu) => {
  container.replaceChildren();
  const head = createElement('div', 'menu-header');
  head.appendChild(createElement('h4', '', menu.view === 'weekly' ? 'Weekly Menu' : 'Daily Menu'));
  head.appendChild(createElement('p', 'menu-timeperiod', menu.timeperiod || menu.date || ''));
  container.appendChild(head);

  if (!menu.days.length) {
    container.appendChild(createElement('p', 'empty-day', 'No menu published for this period.'));
  }

  menu.days.forEach((day) => {
    const section = createElement('section', 'menu-day');
    section.appendChild(createElement('h5', '', day.label));
    if (!day.items.length) {
      section.appendChild(createElement('p', 'empty-day', 'No menu published for this day.'));
    } else {
      day.items.forEach((dish) => section.appendChild(createDish(dish)));
    }
    container.appendChild(section);
  });

  const source = createElement('a', 'source-link', 'View original menu on Sodexo');
  source.href = menu.source;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  container.appendChild(source);
};

const createCard = (restaurant) => {
  const card = createElement('li', 'restaurant-card');
  const titleRow = createElement('div', 'title-row');
  titleRow.appendChild(createElement('h3', '', restaurant.name));

  const favButton = createElement('button', 'favorite-button');
  favButton.type = 'button';
  const updateFavoriteButton = () => {
    const selected = favorites.includes(restaurant.id);
    favButton.textContent = selected ? '★ Saved' : '☆ Favorite';
    favButton.setAttribute('aria-pressed', String(selected));
    favButton.setAttribute('aria-label', selected ? `Remove ${restaurant.name} from favorites` : `Add ${restaurant.name} to favorites`);
  };
  updateFavoriteButton();
  favButton.addEventListener('click', () => {
    favorites = favorites.includes(restaurant.id)
      ? favorites.filter((id) => id !== restaurant.id)
      : [...favorites, restaurant.id];
    // Keep favorites working even when the browser blocks localStorage.
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(favorites));
    } catch (error) {
      console.warn('Favorites could not be saved to this browser:', error);
    }
    updateFavoriteButton();
    if (favoritesCheckbox.checked) renderRestaurants();
  });
  titleRow.appendChild(favButton);
  card.appendChild(titleRow);

  card.appendChild(createElement('p', 'restaurant-city', `📍 ${restaurant.city}, Finland`));
  card.appendChild(createElement('p', 'address', restaurant.address));
  card.appendChild(createElement('p', 'provider', 'Menu provider: Sodexo'));

  const actions = createElement('div', 'card-actions');
  const dailyButton = createElement('button', 'primary-button', 'Daily Menu');
  dailyButton.type = 'button';
  const weeklyButton = createElement('button', 'secondary-button', 'Weekly Menu');
  weeklyButton.type = 'button';
  const menuPanel = createElement('div', 'menu-panel');
  menuPanel.hidden = true;
  menuPanel.setAttribute('aria-live', 'polite');

  const closeMenu = () => {
    menuPanel.hidden = true;
    dailyButton.classList.remove('selected');
    weeklyButton.classList.remove('selected');
  };

  let activeView = null;
  let currentRequest = 0;

  const loadMenu = async (view) => {
    if (!menuPanel.hidden && activeView === view && (view === 'weekly' || menuPanel.dataset.date === dateInput.value)) {
      closeMenu();
      activeView = null;
      return;
    }
    activeView = view;
    const request = ++currentRequest;
    const requestedDate = dateInput.value;
    const requestedDateVersion = dateVersion;
    const isCurrent = () => request === currentRequest
      && (view !== 'daily' || requestedDateVersion === dateVersion);
    menuPanel.hidden = false;
    menuPanel.dataset.date = requestedDate;
    dailyButton.classList.toggle('selected', view === 'daily');
    weeklyButton.classList.toggle('selected', view === 'weekly');
    menuPanel.textContent = 'Loading menu...';
    dailyButton.disabled = true;
    weeklyButton.disabled = true;

    const params = new URLSearchParams({view});
    if (view === 'daily') params.set('date', requestedDate);

    try {
      const response = await fetch(`/api/finland/restaurants/${restaurant.id}/menu?${params.toString()}`);
      const menu = await response.json();
      if (!response.ok) throw new Error(menu.message || 'Cannot load menu');
      if (isCurrent()) renderMenu(menuPanel, menu);
    } catch (error) {
      if (isCurrent()) menuPanel.textContent = error.message;
    } finally {
      if (request === currentRequest) {
        dailyButton.disabled = false;
        weeklyButton.disabled = false;
      }
    }
  };

  dailyButton.addEventListener('click', () => loadMenu('daily'));
  weeklyButton.addEventListener('click', () => loadMenu('weekly'));
  actions.appendChild(dailyButton);
  actions.appendChild(weeklyButton);

  const website = createElement('a', 'restaurant-link', 'Restaurant website');
  website.href = restaurant.sourceUrl;
  website.target = '_blank';
  website.rel = 'noopener noreferrer';
  actions.appendChild(website);

  card.appendChild(actions);
  card.appendChild(menuPanel);
  return card;
};

// Populate the City dropdown from the API, so new cities (e.g. Espoo)
// appear automatically whenever a restaurant is added to the backend.
const updateCityOptions = () => {
  const previousCity = citySelect.value;
  const cities = [...new Set(restaurants
    .map((restaurant) => restaurant.city)
    .filter((city) => typeof city === 'string' && city.trim())
    .map((city) => city.trim()))]
    .sort((a, b) => a.localeCompare(b, 'en'));

  const allCitiesOption = createElement('option', '', 'All cities');
  allCitiesOption.value = '';
  const cityOptions = cities.map((city) => {
    const option = createElement('option', '', city);
    option.value = city;
    return option;
  });

  citySelect.replaceChildren(allCitiesOption, ...cityOptions);
  citySelect.value = cities.includes(previousCity) ? previousCity : '';
};

const renderRestaurants = () => {
  const query = searchInput.value.trim().toLowerCase();
  const city = citySelect.value;
  const onlyFavorites = favoritesCheckbox.checked;
  const results = restaurants.filter((restaurant) =>
    restaurant.name.toLowerCase().includes(query)
    && (!city || restaurant.city === city)
    && (!onlyFavorites || favorites.includes(restaurant.id))
  );

  listElement.replaceChildren();
  results.forEach((restaurant) => listElement.appendChild(createCard(restaurant)));
  statusElement.textContent = `${results.length} student restaurant${results.length === 1 ? '' : 's'} found`;

  if (!results.length) {
    const message = onlyFavorites && favorites.length === 0
      ? 'No favorites saved yet. Select ☆ Favorite on a restaurant to add one.'
      : 'No restaurants found. Try changing the filters.';
    listElement.appendChild(createElement('li', 'no-results', message));
  }
};

filterForm.addEventListener('submit', (event) => event.preventDefault());
searchInput.addEventListener('input', renderRestaurants);
citySelect.addEventListener('change', renderRestaurants);
favoritesCheckbox.addEventListener('change', renderRestaurants);
// Ignore any old Daily Menu response when the user changes the date.
let dateVersion = 0;
dateInput.addEventListener('change', () => {
  dateVersion += 1;
  // Clear the displayed daily menu after changing the date.
  // Click Daily Menu again to load the menu for the new date.
  document.querySelectorAll('.menu-panel:not([hidden])').forEach((panel) => {
    const card = panel.closest('.restaurant-card');
    if (card?.querySelector('.primary-button.selected')) {
      panel.hidden = true;
      card.querySelector('.primary-button').classList.remove('selected');
    }
  });
});

const loadRestaurants = async () => {
  try {
    const response = await fetch('/api/finland/restaurants');
    if (!response.ok) throw new Error('Could not load restaurants');
    const result = await response.json();
    restaurants = Array.isArray(result.data) ? result.data : [];
    updateCityOptions();
    renderRestaurants();
  } catch (error) {
    statusElement.textContent = error.message;
  }
};

loadRestaurants();
