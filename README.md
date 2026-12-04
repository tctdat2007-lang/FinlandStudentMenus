# USA Restaurant Finder

A responsive restaurant finder for the United States using **SousLab REST API**, **vanilla JavaScript**, **HTML/CSS**, and a small **Node.js + Express** backend.

## Live application

Once the updated version has been deployed: https://finland-student-menus.vercel.app/

> The previous URL `/souslab.html` redirects to the homepage for convenience. The domain still has its older name, but this version contains **only USA restaurants**.

## Features implemented

- Search by restaurant name, US state, city, and cuisine.
- Paginated results via **Load more**.
- Restaurant cards with address and cuisine.
- View available menus, descriptions, and listed prices in a dialog.
- Save/remove restaurants as **Favorites** using browser `localStorage` (no account required).
- Filter the current results to **Menus available**.
- View a restaurant's location on Google Maps, with external Google Maps / OpenStreetMap fallback links.
- **Find nearest shown:** with permission, calculate distances in your browser and highlight the nearest restaurant **among the results currently loaded**. This is **not** a search of the entire US database. Position is not transmitted to the application server.
- Responsive layout for desktop and mobile.

## Running locally

Node.js 18+ is required (Node.js 22+ recommended).

1. Clone the repository and open the folder.
2. Run `npm ci`.
3. Copy `.env.example` to `.env`, then place your own `SOUSLAB_API_KEY` in `.env`.
4. Run `npm start` if your Node installation loads environment variables externally, or use `node --env-file=.env server.js` with Node 20.6+.
5. Open `http://localhost:3000/`.

Do **not** commit `.env` or write the API key in public HTML/JavaScript. The Express server sends API requests using the server-side environment variable.

## API endpoints

- `GET /api/restaurants` — list and filter restaurants, with optional `cursor`.
- `GET /api/restaurants/:id/menu` — get a restaurant's available menu.

## Deployment

The project uses an Express preset on Vercel. Import the GitHub repository, keep the root at `./`, configure `SOUSLAB_API_KEY` as a private environment variable for Production, and deploy. No client-side API key is required.

## Assignment context and limitations

This project uses SousLab as an alternative data source following the instructor's recommendation after the original school data source could not be accessed. Its data covers **restaurants in the United States**, rather than student restaurants in Finland.

**Not implemented:** verified daily/weekly student meal schedules, login/registration, profile editing, and avatar upload. SousLab menu information is not equivalent to date-specific daily/weekly meal schedules; the website does not pretend otherwise.

The Favorites feature uses local browser storage and does not sync between devices. Restaurant coordinates and some menus may be unavailable; the application disables those actions or shows a clear message. The nearest-highlight feature only considers restaurants already visible on the page.

## Manual testing checklist

- [ ] Search for `pizza` in Denver, CO and use **Load more**.
- [ ] Open a menu and check dish descriptions and prices.
- [ ] Save a restaurant, open Favorites, reload, then remove it.
- [ ] Toggle Menus available and check which cards are visible.
- [ ] Open a map and use an external map link if embedding fails.
- [ ] Allow or deny location permission and check the nearest-highlight feedback.
- [ ] Check the interface on a mobile screen.
- [ ] Recheck all features at the public deployment URL.

## Tech stack

- HTML5, CSS3, vanilla ES6+ JavaScript (no React, jQuery, or Bootstrap)
- Node.js, Express 5, native `fetch`
- SousLab REST API
- Google Maps and OpenStreetMap links
- GitHub + Vercel
