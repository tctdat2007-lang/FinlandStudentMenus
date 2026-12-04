# USA Restaurant Finder

A responsive web application for discovering restaurants across the United States, exploring available menus, saving favorites, and viewing restaurant locations. The application uses the **SousLab REST API**, a **vanilla JavaScript** frontend, and a small **Node.js/Express** backend.

**Live website:** https://finland-student-menus.vercel.app/  
**Source code:** https://github.com/tctdat2007-lang/FinlandStudentMenus

> **Assignment context:** The original assignment focuses on student restaurants in Finland and their daily/weekly menus. The instructor recommended SousLab as an alternative data source when the original institution-related data was inaccessible. This implementation therefore focuses on **US restaurants and available menu items**. It does **not** implement date-specific daily/weekly student meal schedules. The alternative data source should not be interpreted as confirmation that the original requirement has been waived.

## Features

| Feature | What it does |
| --- | --- |
| Restaurant search | Finds restaurants by name or keyword. |
| Search filters | Filters by US state, city, and cuisine. City and cuisine need exact API-supported spelling. |
| Restaurant listing | Shows restaurant names, addresses, cuisines, and available actions in a responsive card layout. |
| Load more | Retrieves additional search results using cursor-based pagination. |
| Menu viewer | Opens a scrollable dialog with the available menu sections, dish descriptions, and listed prices. |
| Favorites | Saves and removes restaurants in the browser's `localStorage`; saved restaurants can be viewed separately. |
| Menus available | Filters the currently loaded restaurants to those indicated as having menu items. |
| View Map | Shows one selected restaurant at a time in an embedded Google Map, with direct Google Maps and OpenStreetMap links as fallbacks. |
| Find nearest shown | Requests location permission and highlights the nearest restaurant **among the results currently displayed**, when coordinates are available. |
| Responsive interface | Adapts the search form, cards, and dialogs for desktop and mobile screens. |

The application initially searches **Denver, Colorado**. Clear the location filters to search more broadly across the United States.

## Technologies

- **Frontend:** HTML5, CSS3, vanilla JavaScript (ES6+), native HTML dialogs and browser Geolocation API.
- **Backend:** Node.js, Express 5, native `fetch`.
- **Data source:** [SousLab REST API](https://souslab.site/docs).
- **Maps:** Google Maps embed and external Google Maps/OpenStreetMap links.
- **Hosting and version control:** Vercel and GitHub.

No React, Angular, jQuery, Bootstrap, or other frontend/CSS framework is used.

## Project structure

```text
.
├── public/
│   ├── index.html       # Main USA Restaurant Finder page
│   ├── app.js           # Frontend logic and interactions
│   ├── style.css        # Layout and responsive styles
│   └── souslab.html     # Legacy URL; redirects to /
├── tests/
│   └── project.test.js  # Basic project structure and safety checks
├── server.js            # Express server and SousLab API proxy
├── package.json
├── package-lock.json
├── test-api.mjs       # Optional manual SousLab API test script
├── .env.example          # Environment variable template (no real key)
├── .gitignore
└── README.md
```

## Run locally

**Requirements:** Node.js 20.6+ (Node.js 22 recommended), npm, and a valid SousLab API key.

1. Clone the repository and open its directory:

   ```bash
   git clone https://github.com/tctdat2007-lang/FinlandStudentMenus.git
   cd FinlandStudentMenus
   ```

2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env` and add your own key:

   ```dotenv
   SOUSLAB_API_KEY=your_own_api_key_here
   ```

4. Start the server with Node.js's environment-file support:

   ```bash
   node --env-file=.env server.js
   ```

5. Open **http://localhost:3000/** in a browser.

> `npm start` also starts the Express server, but the `SOUSLAB_API_KEY` environment variable must already be supplied by the hosting environment or shell. `npm start` does not automatically load `.env` in this project.

**Security:** Keep `.env` private. The API key is sent to SousLab from the Express backend in an `X-API-Key` header, never from public browser JavaScript. Do not commit `.env`, paste credentials into source files, or include them in screenshots.

## How it works

1. The browser sends searches to the local Express endpoint `GET /api/restaurants`.
2. The Express backend queries SousLab using the server-side API key and returns the restaurant data to the browser.
3. A selected menu is fetched through `GET /api/restaurants/:id/menu`; recently fetched menus are cached temporarily.
4. Favorites are stored locally in the user's browser. No account or database is required.
5. Map links use the restaurant coordinates supplied by SousLab. With permission, the browser compares the user's location with the currently displayed restaurant coordinates to identify the nearest of those results.

### Application API routes

| Route | Purpose |
| --- | --- |
| `GET /api/restaurants` | Search and filter restaurants; supports optional pagination cursor. |
| `GET /api/restaurants/:id/menu` | Retrieve available menu information for one restaurant. |

The API key is never returned to the frontend.

## Deployment (Vercel)

The application is deployed as an **Express** project on Vercel.

1. Import this repository from GitHub into a new Vercel project.
2. Keep the root directory at `./` and select the Express application preset if prompted.
3. Set `SOUSLAB_API_KEY` as a private **Production** environment variable in Vercel. Never add its value to the repository.
4. Deploy from the `main` branch.
5. Check the homepage and the search, menu, favorites, map, and location features at the public URL.

The old path `/souslab.html` contains a browser redirect to `/`, so previously shared links can still be used.

## Testing

Run the project's basic automated checks:

```bash
npm test
```

Also verify these flows manually on both localhost and the deployed website:

- Search for **pizza** in **Denver, CO**, then select **Load more restaurants**.
- Open a restaurant menu and check dish names, descriptions, and prices.
- Save a restaurant, open **Favorites**, reload the page, and remove it again.
- Turn **Menus available** on and off; verify that it affects the loaded results.
- Open **View Map** and, if needed, use an external map link.
- Select **Find nearest shown**, allow or deny location permission, and verify the feedback.
- Check the layout on both a desktop screen and a narrow mobile screen.

Automated tests provide basic structural checks; they do not replace testing with live SousLab API responses. The separate `test-api.mjs` script is a simple API connectivity example and may print a connection error if no valid key or network access is available.

## Limitations and scope

- **Geographic scope:** This application searches **US restaurants**, not student restaurants in Finland.
- **Menu schedules:** SousLab supplies available restaurant menus and dishes; it does not provide verified daily/weekly student lunch schedules equivalent to the original assignment's Finnish data source. Daily/Weekly Menu selection is therefore **not implemented**.
- **Favorites:** Favorites are saved in browser storage, not in user accounts. They do not sync between devices or browsers.
- **Menus available:** This filter checks the data already loaded in the browser; it does not search every restaurant in the SousLab dataset.
- **Nearest restaurant:** The highlight is based only on the restaurants currently displayed and with usable coordinates. It is **not** a global nearest-restaurant search across the United States.
- **Geolocation and maps:** Location access requires user permission. The app keeps the browser's geolocation result in the current tab; external map providers receive the restaurant coordinates when opened. Some restaurants may lack coordinates, menus, or prices, and embedded maps may be blocked by the browser or network.
- **Not implemented:** User login/registration, profile editing, and profile-picture upload.

## Further reading

- [SousLab developer documentation](https://souslab.site/docs)
- [SousLab API reference](https://api.souslab.site/docs)
