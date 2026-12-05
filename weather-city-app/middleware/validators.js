const { body, query, validationResult } = require('express-validator');

// Letters (any language), spaces, dot, comma, apostrophe, hyphen.
const CITY_PATTERN = /^[\p{L}\p{M}\s.,'-]+$/u;

const cityRules = chain => chain
  .trim()
  .notEmpty().withMessage('Please enter a city name.').bail()
  .isLength({ min: 2, max: 60 }).withMessage('City name must be 2–60 characters long.').bail()
  .matches(CITY_PATTERN).withMessage('City name can contain only letters, spaces and . , \' -');

const validateCityBody = cityRules(body('city'));     // for the HTML form (POST)
const validateCityQuery = cityRules(query('city'));   // for the JSON API (GET)

// Middleware: stores first error per field on req.validationErrors
function collectErrors(req, res, next) {
  const result = validationResult(req);
  req.validationErrors = result.isEmpty()
    ? null
    : Object.fromEntries(result.array().map(e => [e.path, e.msg]));
  next();
}

module.exports = { validateCityBody, validateCityQuery, collectErrors };
