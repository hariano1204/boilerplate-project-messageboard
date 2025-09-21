'use strict';
require('dotenv').config();
const express     = require('express');
const bodyParser  = require('body-parser');
const cors        = require('cors');
const helmet      = require('helmet');
const { MongoClient } = require('mongodb');

const apiRoutes         = require('./routes/api.js');
const fccTestingRoutes  = require('./routes/fcctesting.js');
const runner            = require('./test-runner');

const app = express();

// ✅ Configuraciones de seguridad con helmet
app.use(helmet.noSniff());
app.use(helmet.xssFilter());
app.use(helmet.frameguard({ action: 'sameorigin' }));
app.use(helmet.dnsPrefetchControl());
app.use(helmet.referrerPolicy({ policy: 'same-origin' }));

// ⚠️ Deshabilitar CSP porque FCC lo pide así
app.use(helmet({ contentSecurityPolicy: false }));

// Archivos estáticos
app.use('/public', express.static(process.cwd() + '/public'));

// CORS para FCC testing
app.use(cors({ origin: '*' }));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Middleware no-cache
app.use((req, res, next) => {
  res.header('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.header('Pragma', 'no-cache');
  res.header('Expires', '0');
  next();
});

// Rutas front-end
app.route('/b/:board/')
  .get((req, res) => {
    res.sendFile(process.cwd() + '/views/board.html');
  });

app.route('/b/:board/:threadid')
  .get((req, res) => {
    res.sendFile(process.cwd() + '/views/thread.html');
  });

app.route('/')
  .get((req, res) => {
    res.sendFile(process.cwd() + '/views/index.html');
  });

// Rutas para pruebas FCC
fccTestingRoutes(app);

// Configuración de DB
const MONGO_URI = process.env.DB || process.env.MONGO_URI || 'mongodb://localhost:27017/anonymous_messageboard';
const PORT = process.env.PORT || 3000;

// Inicializar con almacenamiento en memoria (fallback)
app.locals.db = createMemoryStorage();

// Montar rutas API
apiRoutes(app);

// 👉 Simulación de base de datos en memoria
function createMemoryStorage() {
  const threads = [];
  return {
    collection: () => ({
      insertOne: async (doc) => {
        if (!doc._id) doc._id = new ObjectId();
        threads.push({ ...doc });
        return { insertedId: doc._id };
      },
      find: () => ({
        sort: () => ({
          limit: () => ({
            toArray: async () => threads
          })
        })
      }),
      findOne: async (query) => threads.find(t => t._id.toString() === query._id.toString()),
      updateOne: async () => ({ matchedCount: 1 }),
      deleteOne: async () => ({ deletedCount: 1 })
    })
  };
}

// Conexión a MongoDB
async function startServer() {
  try {
    console.log('Attempting to connect to MongoDB...');
    const client = await MongoClient.connect(MONGO_URI, {
      connectTimeoutMS: 5000,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 5000
    });
    const db = client.db();
    app.locals.db = db;
    console.log('Connected to MongoDB successfully');
    startExpressServer();
  } catch (err) {
    console.log('MongoDB connection failed, using memory storage:', err.message);
    app.locals.db = createMemoryStorage();
    startExpressServer();
  }
}

function startExpressServer() {
  // Middleware 404
  app.use((req, res) => {
    res.status(404).type('text').send('Not Found');
  });

  // Iniciar servidor
  const listener = app.listen(PORT, '0.0.0.0', () => {
    console.log('Your app is listening on port ' + listener.address().port);

    if (process.env.NODE_ENV === 'test') {
      console.log('Running Tests...');
      setTimeout(() => {
        try {
          runner.run();
        } catch (e) {
          console.log('Tests are not valid:');
          console.error(e);
        }
      }, 1500);
    }
  });
}

startServer();

module.exports = app; // for testing
