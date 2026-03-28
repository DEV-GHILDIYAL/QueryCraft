/**
 * QueryCraft Real-time SSE Delivery POC
 * Demonstrates the Worker -> Redis -> API -> Client flow.
 */

const EventEmitter = require('events');
const eventBus = new EventEmitter(); // Simulating Redis Pub/Sub

// 1. SSE Connection Handler (Simplified Express-like middleware)
function handleSSEConnection(req, res) {
  const clientId = req.query.clientId;
  console.log(`[SSE] Client ${clientId} connected.`);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });

  // Heartbeat to keep connection alive
  const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000);

  // Listen for query updates on the bus
  const onQueryUpdate = (data) => {
    if (data.clientId === clientId) {
      console.log(`[SSE] Pushing update to client ${clientId}: ${data.status}`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    }
  };

  eventBus.on('query_update', onQueryUpdate);

  req.on('close', () => {
    console.log(`[SSE] Client ${clientId} disconnected.`);
    clearInterval(heartbeat);
    eventBus.off('query_update', onQueryUpdate);
  });
}

// 2. Mock Worker Action
function simulateWorkerCompletion(jobId, clientId) {
  console.log(`[Worker] Job ${jobId} finished. Publishing to Redis...`);
  
  // Simulated Redis Publish
  setTimeout(() => {
    eventBus.emit('query_update', {
      jobId,
      clientId,
      status: 'COMPLETED',
      resultUrl: `https://s3.query-results/${jobId}.json`
    });
  }, 2000);
}

// --- TEST RUN ---
const mockReq = { query: { clientId: 'user_123' }, on: (event, cb) => {} };
const mockRes = { 
  writeHead: (status, headers) => console.log(`[SSE] Response Started: ${status}`),
  write: (data) => console.log(`[SSE] Sending Data: ${data.trim()}`)
};

handleSSEConnection(mockReq, mockRes);
simulateWorkerCompletion('job_999', 'user_123');
