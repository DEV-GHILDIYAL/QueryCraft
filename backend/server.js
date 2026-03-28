require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const NodeCache = require('node-cache');
const { router: authRoutes, authenticateToken } = require('./routes/auth');

// Initialize In-Memory Cache (Cost-Effective alternative to Redis)
const mainCache = new NodeCache({ stdTTL: 600, checkperiod: 120 });
global.mainCache = mainCache;
const uploadRoutes = require('./routes/upload');
const queryRoutes = require('./routes/query');
const workspaceRoutes = require('./routes/workspace');

const app = express();
const PORT = process.env.PORT || 5001;

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { error: 'Too many requests, please try again later.' }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use('/api/', limiter); // Apply to all API routes

// Routes
app.use('/api/auth', authRoutes);

// Protected Routes
app.use('/api/upload', authenticateToken, uploadRoutes);
app.use('/api/query', authenticateToken, queryRoutes);
app.use('/api/workspaces', authenticateToken, workspaceRoutes);

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`- Auth:   http://localhost:${PORT}/api/auth`);
  console.log(`- Upload: http://localhost:${PORT}/api/upload (Protected)`);
  console.log(`- Query:  http://localhost:${PORT}/api/query (Protected)`);
  console.log(`- Workspaces: http://localhost:${PORT}/api/workspaces (Protected)`);
});
