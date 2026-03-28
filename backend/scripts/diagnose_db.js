const { Client } = require('pg');
require('dotenv').config({ path: '../.env' });

async function diagnose() {
  console.log('🔍 Starting Database Diagnostics...');
  console.log(`📡 URL: ${process.env.DATABASE_URL || 'NOT SET'}`);
  
  if (!process.env.DATABASE_URL) {
    console.error('❌ ERROR: DATABASE_URL is missing from .env');
    return;
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 2000,
  });

  try {
    await client.connect();
    console.log('✅ Port 5432 is OPEN and accepting connections!');
    
    const res = await client.query('SELECT version()');
    console.log(`✅ PostgreSQL Version: ${res.rows[0].version}`);
    
    const dbRes = await client.query('SELECT current_database()');
    console.log(`✅ Current Database: ${dbRes.rows[0].current_database}`);
    
    console.log('\n🚀 ALL SYSTEMS GO! You can now run node seed.js');
  } catch (err) {
    console.error('\n❌ DIAGNOSIS: Connection Failed');
    console.error(`🔴 Error Code: ${err.code}`);
    console.error(`🔴 Message: ${err.message}`);

    if (err.code === 'ECONNREFUSED') {
      console.log('\n💡 COMMON FIXES for ECONNREFUSED:');
      console.log('1. Ensure PostgreSQL is INSTALLED on your machine.');
      console.log('2. Ensure the PostgreSQL SERVICE is running (check Services.msc on Windows).');
      console.log('3. Check if your .env port matches your Postgres port (default is 5432).');
    } else if (err.message.includes('password authentication failed')) {
      console.log('\n💡 COMMON FIX: Your .env password likely does not match your Postgres password.');
    } else if (err.message.includes('database "querycraft" does not exist')) {
      console.log('\n💡 COMMON FIX: You need to create the database manually first: CREATE DATABASE querycraft;');
    }
  } finally {
    await client.end();
  }
}

diagnose();
