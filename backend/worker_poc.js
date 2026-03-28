/**
 * QueryCraft Async Worker POC
 * Simulates a worker pulling jobs from SQS and processing them.
 */

const { SqlCompiler } = require('./compiler_poc');

// Mock services
const mockRedis = {
  set: (key, val) => console.log(`[Redis] Stored result for ${key}`),
  get: (key) => null
};

const mockS3 = {
  upload: (key, data) => console.log(`[S3] Large result uploaded to s3://query-results/${key}`)
};

const mockDB = {
  execute: async (sql, params) => {
    console.log(`[DB] Executing: ${sql}`);
    // Simulate query result
    return [{ id: 1, name: "Test User" }, { id: 2, name: "Another User" }];
  }
};

async function processJob(job) {
  console.log(`\n--- PROCESSING JOB: ${job.id} ---`);
  
  try {
    const compiler = new SqlCompiler();
    const { sql, params } = compiler.compile(job.ast);

    // 1. Safety Check (EXPLAIN)
    console.log(`[Worker] Running EXPLAIN for cost estimation...`);
    
    // 2. Execution with timeout (simulated)
    const results = await mockDB.execute(sql, params);
    const resultJson = JSON.stringify(results);

    // 3. Selective Persistence
    if (resultJson.length < 1024 * 1024) { // < 1MB
      await mockRedis.set(`result:${job.id}`, resultJson);
    } else {
      await mockS3.upload(`${job.id}.json`, resultJson);
      await mockRedis.set(`result:${job.id}:ptr`, `s3://${job.id}.json`);
    }

    console.log(`[Worker] Job ${job.id} COMPLETED SUCCESS`);
  } catch (err) {
    console.error(`[Worker] Job ${job.id} FAILED: ${err.message}`);
  }
}

// Simulated Job
const job = {
  id: "job_777",
  tenantId: "tenant_abc",
  ast: {
    from: "employees",
    select: ["name", "salary"],
    where: [{ column: "department", operator: "=", value: "engineering" }],
    limit: 10
  }
};

processJob(job);
