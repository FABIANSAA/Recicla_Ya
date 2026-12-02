const express = require('express');
const cors = require('cors');
const errorHandler = require('./middlewares/errorHandler');

const authRoutes = require('./modules/auth/auth.routes');
const centersRoutes = require('./modules/centers/centers.routes');
const metricsRoutes = require('./modules/metrics/metrics.routes');
const pickupsRoutes = require('./modules/pickups/pickups.routes');
const routesRoutes = require('./modules/routes/routes.routes');
const usersRoutes = require('./modules/users/users.routes');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/autenticacion', authRoutes);
app.use('/api/centros', centersRoutes);
app.use('/api/metricas', metricsRoutes);
app.use('/api/solicitudes', pickupsRoutes);
app.use('/api/rutas', routesRoutes);
app.use('/api/usuarios', usersRoutes);

app.use(errorHandler);

module.exports = app;