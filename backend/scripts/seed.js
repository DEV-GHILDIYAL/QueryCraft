const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
require('dotenv').config({ path: '../.env' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function seed() {
  const email = 'user@example.com';
  const password = 'password';
  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    // 1. Create Default Tenant
    const tenantRes = await pool.query(
      'INSERT INTO tenants (name) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id',
      ['Default Organization']
    );
    
    let tenantId;
    if (tenantRes.rows.length > 0) {
      tenantId = tenantRes.rows[0].id;
    } else {
      const existing = await pool.query('SELECT id FROM tenants WHERE name = $1', ['Default Organization']);
      tenantId = existing.rows[0].id;
    }

    // 2. Create Default User
    await pool.query(
      'INSERT INTO users (tenant_id, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING',
      [tenantId, email, hashedPassword]
    );

    console.log('✅ Database seeded successfully!');
    console.log(`User: ${email} / Password: ${password}`);
  } catch (err) {
    console.error('❌ Seeding failed:', err);
  } finally {
    await pool.end();
  }
}

seed();
