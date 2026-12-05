# Weather Station System (Node.js + Express)

Enter a city name → the server validates it, fetches live data from the free Open-Meteo API
(no API key needed) and shows temperature, feels-like, humidity, wind, pressure, rainfall and a 3-day forecast.

## Run
    npm install
    npm start        # http://localhost:3000

## Routes
| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Home page with form |
| POST | `/weather` | Process form, validate, show result |
| GET | `/api/weather?city=Pune` | Same data as JSON |
| GET | `/health` | Health check for hosting |

## Concepts
- **Routing**: `routes/weather.js` (Express Router)
- **Middleware**: `middleware/logger.js` (custom), `express.urlencoded/json/static`, validation + error middleware
- **Server-side validation**: `middleware/validators.js` (express-validator)
- **Error handling**: 404 (city not found / page not found), 422 (invalid input), 502 (weather service down), 500
- **Static files**: `public/`
- **Service layer + caching**: `services/weather.js` (10-minute in-memory cache)

## Deploy (Render)
Push to GitHub → Render auto-deploys (Build: `npm install`, Start: `npm start`, Health check: `/health`).
