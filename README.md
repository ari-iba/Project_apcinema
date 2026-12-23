# APCinema

School project for the course ERP Applications (AP Hogeschool): a small cinema management system with one SAP CAP backend (Node.js, SQLite) and four freestyle SAPUI5 apps, plus a Fiori Elements app for the stock (extension).

| App | What it does |
|---|---|
| Movie Management | List of movies (title, genre, language, duration, average rating) with search, filters and sorting; movie detail with screenings and reviews; add a review; create a new movie together with its first screening |
| Order Management | Flexible Column Layout: orders on the left, order detail on the right; create an order with a wizard in four steps (customer, screening, tickets and snacks, overview); pay a draft order |
| Screening Planning | Planning calendar with the halls as rows and the screenings as appointments (day and week view); details, edit and delete of future screenings |
| Box Office Leaderboard | Ranking of the movies by average rating, number of reviews and occupancy, calculated in a CDS view |

## Prerequisites

- Node.js 22.12 or newer (required by `@sap/cds` 10; developed with Node.js 26)
- The CAP development kit, installed globally:

  ```
  npm install -g @sap/cds-dk
  ```

- An internet connection: the apps load SAPUI5 1.154.1 from `https://sapui5.hana.ondemand.com`

## Install and start

```
npm install
cds watch
```

The server starts on http://localhost:4004.

The database is SQLite **in memory**. Every restart of `cds watch` loads the test data again from `db/data`, so all changes (new orders, movies, reviews …) are gone after a restart.

The test data contain past screenings in December 2026 and future screenings in March–April 2027.

## Apps

| App | URL |
|---|---|
| Movie Management | http://localhost:4004/apcinema.movies/index.html |
| Order Management | http://localhost:4004/apcinema.orders/index.html |
| Screening Planning | http://localhost:4004/apcinema.planning/index.html |
| Box Office Leaderboard | http://localhost:4004/apcinema.leaderboard/index.html |
| Stock Management | http://localhost:4004/apcinema.stock/index.html |

`npm run watch-movies`, `watch-orders`, `watch-planning`, `watch-leaderboard` and `watch-stock` start the server and open the app in the browser.

## Services

| Service | URL |
|---|---|
| MovieService | http://localhost:4004/odata/v4/movies |
| OrderService | http://localhost:4004/odata/v4/orders |
| PlanningService | http://localhost:4004/odata/v4/planning |
| LeaderboardService | http://localhost:4004/odata/v4/leaderboard |
| AdminService | http://localhost:4004/odata/v4/admin |

Add `/$metadata` to a service URL to see its entities.

## Users and roles

Authentication is mocked. Log in with one of these users:

| User | Password | Role | What they can do |
|---|---|---|---|
| `manager` | `manager123` | Manager | Everything |
| `cashier` | `cashier123` | Cashier | Read everything; create orders and pay them; create customers; add reviews; change and delete **future** screenings; restock products (change the stock only) |

These are test users for local development only (mocked authentication in `package.json`), not real accounts.

The cashier cannot create movies or screenings, cannot change or delete movies, orders or customers, and cannot create or delete products or change their name or price (403). The button "New movie" is hidden for the cashier.

Without a login every service answers 401; a user without one of the two roles gets 403.

**Switching users:** the browser remembers the login until it is closed. To log in as another user, open the app in a private window (or another browser).

## Tests

The HTTP tests are in `test/http/`, one file per service:

- `MovieService.http`
- `OrderService.http`
- `PlanningService.http`
- `LeaderboardService.http`
- `AdminService.http`

Run them with the VS Code extension **REST Client**: start `cds watch`, open a file and click "Send Request" above a request. The title of each test ends with the expected status, for example `-> 409`.

The tests run as `manager` (`@username` at the top of each file). The tests at the bottom of each file run as `cashier` or without a user. Some tests depend on earlier ones, so run a file from top to bottom on a freshly started server.

## Extensions

Besides the core of the assignment, the project contains these extensions:

1. **Stock for snacks and drinks:** every product has a stock; an order with more pieces than in stock is refused (409), and a successful order lowers the stock.
2. **`pay()` action:** a new order starts as DRAFT; the bound action `pay()` changes it to PAID (a second payment gives 409).
3. **Find movie in the planning:** choose a movie in the Screening Planning to show only its screenings, jump to its next screening and choose one of its screenings from a list.
4. **Seat selection:** every hall has seats (rows × seats per row); step 3 of the order wizard shows a seat plan where you choose one seat per ticket; taken seats cannot be chosen; the order detail shows the chosen seats.
5. **Stock management:** the manager manages the products (name, price, stock) in `AdminService`; the cashier can only change the stock, because the employee who restocks also registers it. It is a Fiori Elements screen with draft: changes are saved in a draft and only become active after "Save". The list shows the stock in red (0), orange (1–10) or green (more than 10). New products get the currency EUR. Open it at http://localhost:4004/apcinema.stock/index.html.

## Project structure

| Folder | Content |
|---|---|
| `db/` | Data model (`schema.cds`), leaderboard view (`leaderboard.cds`) and test data (`data/*.csv`) |
| `srv/` | Services (`*.cds`) and their handlers (`*.js`); the rules for screenings are shared in `screening-rules.js` |
| `app/` | The four freestyle SAPUI5 apps and the Fiori Elements app `stock` |
| `test/http/` | HTTP tests per service |
