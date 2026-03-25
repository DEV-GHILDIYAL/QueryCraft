# SQL Playground Visual Builder

## Setup Instructions

### Backend
1. Navigate to `/backend`
2. Run `npm install`
3. Create a `.env` file (already provided)
4. Start the server: `npm start` (or `npm run dev` with nodemon)

### Frontend
1. Navigate to `/frontend`
2. Run `npm install`
3. Start the dev server: `npm run dev`
4. Access at `http://localhost:5173`

---

## AWS Deployment Steps

### 1. Backend (EC2)
1. Launch an EC2 instance (Ubuntu 22.04 recommended).
2. Install Node.js, NPM, and PM2.
3. Clone the repository and navigate to `/backend`.
4. Run `npm install --production`.
5. Start the server with PM2: `pm2 start server.js --name sql-backend`.
6. Ensure Port 5000 is open in Security Groups.
7. **Storage**: Mount an EBS volume to ensure SQLite `data/` persists between reboots.

### 2. Frontend (S3 + CloudFront)
1. In `/frontend`, run `npm run build`.
2. Create an S3 Bucket and enable "Static Website Hosting".
3. Upload contents of `/frontend/dist` to S3.
4. (Optional) Create a CloudFront distribution for CDN and HTTPS.

---

## Technical Security Safeguards
- **Isolated SQLite DBs**: One `.db` file per user.
- **SQL Sanitization**: Parameterized queries using `sqlite3` parameters.
- **Hard Limits**: Fixed `LIMIT 500` enforced at the SQL level.
- **Execution Safety**: 3s timeout via `Promise.race`.
- **Validation**: Restricted to SELECT, FROM, WHERE, LIMIT blocks.