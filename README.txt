FINLAND STUDENT MENUS - DAILY / WEEKLY MENU
==========================================

WHAT IS NEW
- The website home page (http://localhost:3000/) now shows real student restaurants in Finland.
- View separate, real Daily Menu and Weekly Menu from Sodexo's published JSON data.
- Choose a date for the Daily Menu; weekly menu shows Sodexo's CURRENT published week.
- Filter by restaurant name or city, and save favorites in your own browser.
- The original SousLab restaurant finder is preserved at http://localhost:3000/souslab.html

FILES TO REPLACE/COPY INTO YOUR EXISTING FinlandStudentMenus PROJECT
- Replace server.js
- Replace public/index.html
- Copy public/finland.js and public/finland.css (new files)
- Copy public/souslab.html (backup of your old US website)
- Keep existing public/app.js and public/style.css as they are; included here for convenience.
- Keep your existing .env, .gitignore, package.json, package-lock.json, node_modules.

RUN
1. In WebStorm Terminal stop the current server: Ctrl+C
2. Run: node --env-file=.env server.js
3. Visit: http://localhost:3000/
4. Test Daily Menu (choose date) and Weekly Menu for Metropolia Myllypuro and Myyrmaki.
5. The former US version is available at http://localhost:3000/souslab.html

HOW IT WORKS
Browser -> Node.js Express -> published Sodexo JSON API -> browser.

GET /api/finland/restaurants
GET /api/finland/restaurants/158/menu?view=daily&date=2026-12-04
GET /api/finland/restaurants/158/menu?view=weekly

VERIFIED SODEXO RESTAURANT IDS
- 158 = Metropolia Myllypuro, Helsinki
- 152 = Metropolia Myyrmaki, Vantaa
- 102 = Flavoria Medisiina D, Turku

IMPORTANT
- Public menus can be empty on weekends, holidays or if not published.
- Do NOT put SOUSLAB_API_KEY in client-side public/ files, public GitHub code, or Netlify static builds.
- Hosting: this app needs a Node.js backend. Static-only Netlify Drop will not serve /api/finland routes.
- To fulfill the assignment, publish a publicly accessible Node site and source on GitHub.
- Learn and be able to explain the code. Follow your course's AI disclosure rules.
- This ZIP is a code template; live operation still depends on Sodexo and hosting connectivity.

DATA SOURCES
- https://www.sodexo.fi/en/student-restaurants
- https://www.sodexo.fi/ruokalistat/output/daily_json/158/2026-12-04
- https://www.sodexo.fi/ruokalistat/output/weekly_json/158
