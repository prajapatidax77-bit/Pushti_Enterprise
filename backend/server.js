import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import zlib from 'zlib';
import { config } from './config/config.js';
import { connectDB } from './config/db.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import companyRoutes from './routes/companyRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import supplierRoutes from './routes/supplierRoutes.js';
import ledgerRoutes from './routes/ledgerRoutes.js';
import voucherRoutes from './routes/voucherRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import billingRoutes from './routes/billingRoutes.js';

// Dedicated Modular Routes for Vouchers
import purchaseRoutes from './routes/purchaseRoutes.js';
import salesRoutes from './routes/salesRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import receiptRoutes from './routes/receiptRoutes.js';
import journalRoutes from './routes/journalRoutes.js';

// Dedicated Modular Routes for Reports
import dayBookRoutes from './routes/dayBookRoutes.js';
import registerRoutes from './routes/registerRoutes.js';
import outstandingRoutes from './routes/outstandingRoutes.js';
import financialReportRoutes from './routes/financialReportRoutes.js';
import fiscalYearRoutes from './routes/fiscalYearRoutes.js';
import userRoutes from './routes/userRoutes.js';
import { User } from './models/User.js';

const app = express();

// Connect Database
connectDB().then(async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      await User.create({
        firstName: 'Admin',
        lastName: 'User',
        username: 'admin',
        password: 'admin',
        role: 'admin',
        active: true
      });
      console.log('[Auth] Default administrator initialized: admin / admin');
    }
  } catch (err) {
    console.error('[Auth] Auto-seeding default user error:', err.message);
  }
});

// Middleware
const allowedOrigins = [
  config.origin,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
  'http://192.168.0.16:3000',
  'http://192.168.0.16:5173',
  'http://192.168.0.23:5173',
  'http://192.168.0.23:3000'
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      if (/^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Api_Id']
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Lightweight Gzip compression for JSON responses >= 1KB (dramatically reduces live payload transfer time)
app.use((req, res, next) => {
  const acceptEncoding = req.headers['accept-encoding'] || '';
  if (!acceptEncoding.includes('gzip')) {
    return next();
  }
  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const jsonStr = JSON.stringify(body);
      if (jsonStr && jsonStr.length >= 1024) {
        const compressed = zlib.gzipSync(jsonStr);
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Length', compressed.length);
        return res.send(compressed);
      }
    } catch (_) {
      // Fallback to standard JSON response on compression error
    }
    return origJson(body);
  };
  next();
});

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', system: 'Tally Prime Double-Entry Accounting ERP', timestamp: new Date() });
});
app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', system: 'Tally Prime Double-Entry Accounting ERP (v1)', timestamp: new Date() });
});

// Mount all routes on both /api and /api/v1
const apiPrefixes = ['/api', '/api/v1'];
apiPrefixes.forEach((prefix) => {
  // Dedicated Voucher Endpoints
  app.use(`${prefix}/purchases`, purchaseRoutes);
  app.use(`${prefix}/sales`, salesRoutes);
  app.use(`${prefix}/payments`, paymentRoutes);
  app.use(`${prefix}/receipts`, receiptRoutes);
  app.use(`${prefix}/journals`, journalRoutes);

  // Dedicated Report Endpoints
  app.use(`${prefix}/daybook`, dayBookRoutes);
  app.use(`${prefix}/registers`, registerRoutes);
  app.use(`${prefix}/outstanding`, outstandingRoutes);
  app.use(`${prefix}/financial-reports`, financialReportRoutes);

  // Core & Backward-Compatible Routes
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}/users`, userRoutes);
  app.use(`${prefix}/company`, companyRoutes);
  app.use(`${prefix}/profile`, companyRoutes);
  app.use(`${prefix}/restaurant`, companyRoutes);
  app.use(`${prefix}/restaurants`, companyRoutes);
  app.use(`${prefix}/fiscal-years`, fiscalYearRoutes);
  app.use(`${prefix}/customers`, customerRoutes);
  app.use(`${prefix}/suppliers`, supplierRoutes);
  app.use(`${prefix}/ledgers`, ledgerRoutes);
  app.use(`${prefix}/vouchers`, voucherRoutes);
  app.use(`${prefix}/reports`, reportRoutes);
  app.use(`${prefix}/billing`, billingRoutes);
});

// Error Handler
app.use(errorHandler);

import { execSync } from 'child_process';

// Ensure the configured port is not locked by an orphaned node process
function ensurePortFree(port) {
  try {
    if (process.platform === 'win32') {
      const netstat = execSync(`netstat -ano | findstr :${port}`, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
      const lines = netstat.trim().split('\n');
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        const localAddr = parts[1] || '';
        const state = parts[3] || '';
        const pid = parseInt(parts[parts.length - 1], 10);
        if (localAddr.endsWith(`:${port}`) && state === 'LISTENING' && pid && pid !== process.pid) {
          try {
            const taskInfo = execSync(`tasklist /FI "PID eq ${pid}" /NH /FO CSV`, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
            if (taskInfo.toLowerCase().includes('node')) {
              console.log(`[Port Manager] Freeing port ${port} from previous node process (PID ${pid})...`);
              execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
            }
          } catch (_) { }
        }
      }
    }
  } catch (_) {
    // Port is already free
  }
}

const PORT = config.port;
ensurePortFree(PORT);

const server = app.listen(PORT, () => {
  console.log(`[Tally Backend Server] Running on http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[Server Error] Port ${PORT} is already in use by another process.`);
    ensurePortFree(PORT);
    setTimeout(() => {
      app.listen(PORT, () => {
        console.log(`[Tally Backend Server] Running on http://localhost:${PORT}`);
      });
    }, 1000);
  } else {
    console.error('[Server Error]', err);
    process.exit(1);
  }
});
