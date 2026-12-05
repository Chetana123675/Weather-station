const express = require('express');
const { getWeather } = require('../services/weather');
const { validateCityBody, validateCityQuery, collectErrors } = require('../middleware/validators');
const router = express.Router();

const page = (res, status, data) =>
  res.status(status).render('index', { title: 'Weather Station', weather: null, error: null, city: '', ...data });

// Home page with the form
router.get('/', (req, res) => page(res, 200, {}));

// Form submission (POST) with server-side validation
// If someone opens /weather directly (or refreshes), send them to the home page
router.get('/weather', (req, res) => res.redirect('/'));
router.post('/weather', validateCityBody, collectErrors, async (req, res, next) => {
  const city = (req.body.city || '').trim();
  if (req.validationErrors) return page(res, 422, { city, error: req.validationErrors.city });
  try {
    page(res, 200, { city, weather: await getWeather(city) });
  } catch (err) {
    if (err.status) return page(res, err.status, { city, error: err.message });
    next(err);
  }
});

// JSON API: GET /api/weather?city=Pune
router.get('/api/weather', validateCityQuery, collectErrors, async (req, res, next) => {
  if (req.validationErrors) return res.status(422).json({ errors: req.validationErrors });
  try { res.json(await getWeather(req.query.city.trim())); }
  catch (err) { next(err); }
});

module.exports = router;
