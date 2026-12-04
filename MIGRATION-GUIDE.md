# Updating your existing WebStorm project (Windows)

This ZIP is the **USA-only** version. Do not create a second nested project inside your existing repository.

1. **Back up** your existing `FinlandStudentMenus` project folder.
2. In WebStorm, stop the existing Node server with `Ctrl+C`.
3. Extract this ZIP. Copy the **contents of `AmericaRestaurantFinder/`** into your existing project root, beside your `.env` file, replacing files when asked.
4. **Keep your existing `.env` untouched.** It is intentionally not included in the ZIP.
5. Delete these obsolete files from your existing repository:
   - `public/finland.js`
   - `public/finland.css`
   - `README.txt` (old Finland-specific instructions)
   The old `public/index.html` is replaced with the USA homepage. `public/souslab.html` now redirects to `/`.
6. Run:

   ```powershell
   npm test
   node --env-file=.env server.js
   ```

7. Check these addresses locally:
   - `http://localhost:3000/` — **USA Restaurant Finder**
   - `http://localhost:3000/souslab.html` — redirects to `/`
   - `http://localhost:3000/api/restaurants?state=CO&city=Denver` — JSON results, if your API key is valid

8. Test Search, Favorites, Menus available, View Menu, View Map, Find nearest shown, and Load more. Location permission requires a secure context: `localhost` or HTTPS.
9. When satisfied, push to GitHub:

   ```powershell
   git status
   git add -A
   git diff --cached --name-only
   git commit -m "Focus project on USA restaurants and improve discovery"
   git push origin main
   ```

   Check that `.env` and real API keys are **not** staged before committing.
10. Vercel deploys from GitHub. Visit your production URL and confirm that `/` now shows **USA Restaurant Finder**.

## Notes

- **Do not publish** real `SOUSLAB_API_KEY` credentials.
- This package does **not** include `node_modules/` or `.env`.
- Existing Vercel project/domain name may still be `finland-student-menus` until you rename it under Vercel Settings. That name does not change what the website displays.
- The SousLab API does not establish verified daily/weekly student schedules. Document this honestly in the assignment submission; the instructor's acceptance of the substitution determines how it affects the grade.
- If the map iframe is blocked, use the external Google Maps/OpenStreetMap links.
- **Find nearest shown** only compares results already loaded into the browser, not the full national database.
