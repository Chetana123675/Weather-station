const path = require('path');
const express = require('express');
const requestLogger = require('./middleware/logger');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const weatherRoutes = require('./routes/weather');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

// Middleware pipeline
app.use(requestLogger);                                   // custom: logs every request
app.use(express.urlencoded({ extended: false }));         // parses form data
app.use(express.json());                                  // parses JSON
app.use(express.static(path.join(__dirname, 'public')));  // serves CSS/JS

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/', weatherRoutes);

app.use(notFound);       // 404
app.use(errorHandler);   // central error handler (must be last)

if (require.main === module) {
  app.listen(PORT, () => console.log(`Weather app running on port ${PORT}`));
}
module.exports = app;
