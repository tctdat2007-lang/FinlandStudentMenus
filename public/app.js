const restaurantList = document.querySelector('#restaurant-list');
const statusText = document.querySelector('#status');
const searchForm = document.querySelector('#search-form');
const searchName = document.querySelector('#search-name');
const searchState = document.querySelector('#search-state');
const searchCity = document.querySelector('#search-city');
const searchCuisine = document.querySelector('#search-cuisine');
const resetButton = document.querySelector('#reset-search');
const loadMoreButton = document.querySelector('#load-more');

let currentFilters = {};
let nextCursor = null;
let totalShown = 0;
let requestNumber = 0;
let isLoading = false;

// Create one restaurant card.
const createRestaurantCard = (restaurant) => {
  const card = document.createElement('li');
  card.className = 'restaurant-card';

  const name = document.createElement('h3');
  name.textContent = restaurant.name || 'Unnamed restaurant';

  const address = document.createElement('p');
  address.textContent =
    [restaurant.street, restaurant.city, restaurant.state_code]
      .filter(Boolean)
      .join(', ') || 'Address unavailable';

  const cuisine = document.createElement('p');
  cuisine.textContent = `Cuisine: ${restaurant.cuisine_primary || 'Not available'}`;

  const menuButton = document.createElement('button');
  menuButton.type = 'button';
  menuButton.className = 'menu-button';
  menuButton.textContent = 'View Menu';

  const menuDetails = document.createElement('div');
  menuDetails.className = 'menu-details';
  menuDetails.hidden = true;
  let menuLoaded = false;

  if (restaurant.item_count === 0) {
    menuButton.textContent = 'No menu available';
    menuButton.disabled = true;
  }

  menuButton.addEventListener('click', async () => {
    if (!menuDetails.hidden) {
      menuDetails.hidden = true;
      menuButton.textContent = 'View Menu';
      return;
    }

    menuDetails.hidden = false;
    menuButton.textContent = 'Hide Menu';

    if (menuLoaded) return;

    menuDetails.textContent = 'Loading menu...';
    menuButton.disabled = true;

    try {
      const id = encodeURIComponent(restaurant.restaurant_id);
      const response = await fetch(`/api/restaurants/${id}/menu`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Could not load menu');
      }

      menuDetails.replaceChildren();
      const menus = result.menus || [];

      if (menus.length === 0) {
        menuDetails.textContent = 'No menu available.';
      }

      menus.forEach((menu) => {
        const menuTitle = document.createElement('h4');
        menuTitle.textContent = menu.name || 'Menu';
        menuDetails.appendChild(menuTitle);

        (menu.sections || []).forEach((section) => {
          const sectionTitle = document.createElement('h5');
          sectionTitle.textContent = section.name || 'Other dishes';
          menuDetails.appendChild(sectionTitle);

          (section.items || []).forEach((item) => {
            const row = document.createElement('div');
            row.className = 'menu-item';

            const dishInfo = document.createElement('div');
            dishInfo.className = 'menu-item-name';
            dishInfo.textContent = item.name || 'Unnamed dish';

            if (item.description) {
              const description = document.createElement('small');
              description.textContent = item.description;
              dishInfo.appendChild(description);
            }

            const price = document.createElement('span');
            price.className = 'menu-price';
            price.textContent =
              typeof item.price === 'number' && item.price > 0
                ? `${item.price.toFixed(2)} ${item.currency || 'USD'}`
                : 'Price not listed';

            row.appendChild(dishInfo);
            row.appendChild(price);
            menuDetails.appendChild(row);
          });
        });
      });

      menuLoaded = true;
    } catch (error) {
      menuDetails.textContent = error.message;
    } finally {
      menuButton.disabled = false;
    }
  });

  card.appendChild(name);
  card.appendChild(address);
  card.appendChild(cuisine);
  card.appendChild(menuButton);
  card.appendChild(menuDetails);
  return card;
};

// Search SousLab on the server. Load more uses the next_cursor value.
const loadRestaurants = async (loadMore = false) => {
  if (loadMore && (isLoading || !nextCursor)) return;

  const thisRequest = ++requestNumber;
  isLoading = true;
  loadMoreButton.disabled = true;
  loadMoreButton.hidden = true;

  if (!loadMore) {
    restaurantList.replaceChildren();
    totalShown = 0;
    nextCursor = null;
    statusText.textContent = 'Searching restaurants...';
  } else {
    statusText.textContent = 'Loading more restaurants...';
  }

  const params = new URLSearchParams(currentFilters);
  if (loadMore && nextCursor) params.set('cursor', nextCursor);

  try {
    const response = await fetch(`/api/restaurants?${params.toString()}`);
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Could not load restaurants');
    }
    if (thisRequest !== requestNumber) return;

    const restaurants = result.data || [];
    restaurants.forEach((restaurant) => {
      restaurantList.appendChild(createRestaurantCard(restaurant));
    });

    totalShown += restaurants.length;
    nextCursor = result.next_cursor || null;

    if (totalShown === 0) {
      statusText.textContent = 'No restaurants found. Try different search filters.';
    } else if (typeof result.total === 'number') {
      const totalText = result.total_is_lower_bound
        ? `${result.total.toLocaleString()}+`
        : result.total.toLocaleString();
      statusText.textContent = `Showing ${totalShown} of ${totalText} restaurants`;
    } else {
      statusText.textContent = `${totalShown} restaurants shown`;
    }

    loadMoreButton.hidden = !nextCursor;
  } catch (error) {
    if (thisRequest !== requestNumber) return;
    statusText.textContent = `Error: ${error.message}`;
    loadMoreButton.hidden = !nextCursor;
  } finally {
    if (thisRequest === requestNumber) {
      isLoading = false;
      loadMoreButton.disabled = false;
    }
  }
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

// Prevent an old city (Denver) from remaining when selecting a new state.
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

loadMoreButton.addEventListener('click', () => {
  loadRestaurants(true);
});

// Show Denver restaurants when the page first opens.
currentFilters = {state: 'CO', city: 'Denver'};
loadRestaurants();
