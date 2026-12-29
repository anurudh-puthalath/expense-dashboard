# Expense dashboard

A view-only page that shows how much is safe to spend each day, reading a Google Sheet live after you sign in.

**No spending data lives in this repo.** The page asks Google for read-only access, and remembers these in your browser only: the Sheet's link, your to-dos, your light or dark and menu choices, Google's one-hour access token, and Google's id for your account so signing in again needs no typing. Signing out clears the last two. `sample.js` is made up.

## Files

- `config.js`: Google OAuth client ID (public by design) and the transfer categories
- `sheet.js`: sign-in and reading the Sheet
- `model.js`: turns Sheet rows into totals, no network or page code
- `app.js`, `index.html`, `styles.css`, `theme.js`: the page
- `ocean.js`: the sea and the calendar blocks (canvas)
- `dive.js`: the wave that crosses the screen between the two Overview views
- `motion.js`: cards rising in, amounts counting up, the bubbles when the to-do list is done
- `sample.js`: demo numbers
- `privacy.html`: the privacy policy Google asks for

## The Sheet

Tabs it reads: `Transactions` (columns A to K and S to X), `Summary` (E13 fixed bills, F6 limit if there is no `Limits` tab), and the optional `Limits`, `Bills` and `Goals`. `Limits` has one column per month; a blank month uses the last amount before it. In `Bills`, type Yes in column E for a bill paid from an account the Sheet doesn't track: the "Everything" view then lists it as not in the total.

## Run it

No build step. `npm test` runs the tests. `python3 -m http.server` serves the page. For sign-in to work locally, add that address to the OAuth client's authorised JavaScript origins.
