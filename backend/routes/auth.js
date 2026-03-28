const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dbManager = require('../lib/dbManager');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'sql-builder-secret-key';

router.post('/signup', async (req, res) => {
  const { email, password, organizationName = 'Default Organization' } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    // 1. Create Tenant (Transaction not explicitly shown but advisable in production)
    // NOTE: In PG, returning ID requires a FETCH or using 'all' to get the row.
    // Let's use 'all' for signup to get the row back.
    const tenants = await dbManager.all('SYSTEM', 'INSERT INTO tenants (name) VALUES ($1) RETURNING id', [organizationName]);
    const tenantId = tenants[0].id;

    // 2. Create User linked to Tenant
    await dbManager.all(tenantId, 
      'INSERT INTO users (tenant_id, email, password_hash) VALUES ($1, $2, $3)', 
      [tenantId, email, hashedPassword]
    );

    res.status(201).json({ message: 'User and Tenant created successfully', tenantId });
  } catch (error) {
    console.error('Signup error:', error);
    if (error.message.includes('unique constraint')) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: 'Server error during signup' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    // We search the entire users table (System scope)
    const users = await dbManager.all('SYSTEM', 'SELECT * FROM users WHERE email = $1', [email]);
    const user = users[0];

    if (!user) return res.status(401).json({ error: 'Invalid email or password' });

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) return res.status(401).json({ error: 'Invalid email or password' });

    const token = jwt.sign(
      { userId: user.id, tenantId: user.tenant_id, email: user.email }, 
      JWT_SECRET, 
      { expiresIn: '24h' }
    );
    
    res.json({ token, userId: user.id, tenantId: user.tenant_id, email: user.email });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * Middleware to protect routes and inject tenantId
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access denied' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    req.headers['x-tenant-id'] = user.tenantId; // Use tenantId instead of userId for RLS context
    next();
  });
};

module.exports = { router, authenticateToken };
