import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

function buildConnectionString() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const user = process.env.POSTGRES_USER;
  const password = process.env.POSTGRES_PASSWORD;
  const host = process.env.DB_HOST;
  const dbPort = process.env.DB_PORT || '5432';
  const dbName = process.env.POSTGRES_DB || process.env.DB_NAME;

  if (!user || !password || !host || !dbName) {
    throw new Error(
      'Missing PostgreSQL configuration: provide DATABASE_URL or POSTGRES_USER, POSTGRES_PASSWORD, DB_HOST, and POSTGRES_DB'
    );
  }
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${dbPort}/${dbName}`;
}

const pool = new pg.Pool({ connectionString: buildConnectionString() });
pool.on('error', (err) => {
  console.error('PostgreSQL idle client error:', err.message);
});
app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

app.use((req, res, next) => {
  res.on('finish', () => {
    const route = req.route?.path || (res.statusCode === 404 ? 'unmatched' : req.path);
    httpRequests.inc({
      method: req.method,
      route,
      status_code: String(res.statusCode)
    });
  });
  next();
});

async function initDb(retries = 30, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS books (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        price NUMERIC(10,2) NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      await pool.query(`CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        order_code TEXT NOT NULL,
        book_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title, author, price) VALUES
          ('The Kubernetes Book', 'Nigel Poulton', 29.99),
          ('Designing Data-Intensive Applications', 'Martin Kleppmann', 45.00),
          ('Site Reliability Engineering', 'Betsy Beyer et al.', 39.50),
          ('Prometheus: Up & Running', 'Brian Brazil', 34.99)`);
      }
      return;
    } catch (err) {
      console.error(`Database connection attempt ${attempt}/${retries} failed:`, err.message);
      if (attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (req, res) => {
  if (req.query.probe === 'liveness') {
    return res.json({ status: 'ok', probe: 'liveness' });
  }
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', detail: err.message });
  }
});

app.get('/api/books', async (_req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM books ORDER BY id');
    res.json(result.rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0 } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    const result = await pool.query(
      'INSERT INTO books(title, author, price) VALUES($1, $2, $3) RETURNING *',
      [title, author, price]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.get('/api/orders', async (_req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM orders ORDER BY id DESC LIMIT 50');
    res.json(result.rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/orders', async (req, res, next) => {
  try {
    const bookIds = Array.isArray(req.body.bookIds) ? req.body.bookIds : [];
    const orderId = `ORD-${Date.now()}`;
    await pool.query('INSERT INTO orders(order_code, book_ids) VALUES($1, $2)', [
      orderId,
      JSON.stringify(bookIds)
    ]);
    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId
    });
  } catch (e) {
    next(e);
  }
});

// Controlled error endpoint gated behind ENABLE_ERROR_SIMULATION=true for Q2 alert verification
app.get('/api/simulate-error', (_req, res) => {
  if (process.env.ENABLE_ERROR_SIMULATION !== 'true') {
    return res.status(404).json({ error: 'Not found' });
  }
  res.status(500).json({ error: 'Simulated internal server error for alerting test' });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

initDb()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });
