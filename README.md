# Expense dashboard

A view-only page that shows how much is safe to spend each day, reading a Google Sheet live after you sign in.

**No spending data lives in this repo.** The page asks Google for read-only access, keeps the token in memory, and remembers only the Sheet's link and your light or dark choice in your browser. `sample.js` is made up.

## Files

- `config.js`: Google OAuth client ID (public by design) and the transfer categories
- `sheet.js`: sign-in and reading the Sheet
- `model.js`: turns Sheet rows into totals, no network or page code
- `app.js`, `index.html`, `styles.css`, `theme.js`: the page
- `sample.js`: demo numbers

## The Sheet

Tabs it reads: `Transactions` (columns A to K and S to X), `Summary` (F6 limit, E13 fixed bills), and the optional `Limits`, `Bills` and `Goals`.

## Run it

No build step. `npm test` runs the tests. `python3 -m http.server` serves the page. For sign-in to work locally, add that address to the OAuth client's authorised JavaScript origins.
