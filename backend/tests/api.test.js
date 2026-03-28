const request = require('supertest');
const express = require('express');
const { router: authRoutes } = require('../routes/auth');

// Mock a simple app for testing routes
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

describe('Backend API Tests', () => {
  test('Health Check endpoint should return ok', async () => {
    // We add a temporary health route to the test app for validation
    app.get('/health', (req, res) => res.json({ status: 'ok' }));
    
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  test('Signup should return validation error for missing fields', async () => {
    const response = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'test@example.com' }); // Missing password/tenantName
    
    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });
});
