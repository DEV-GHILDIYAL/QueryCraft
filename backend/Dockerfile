# Use Node.js LTS (Long Term Support) alpine for a small image size
FROM node:20-alpine

# Set the working directory
WORKDIR /app

# Install dependencies first for better caching
COPY package*.json ./
RUN npm install --production

# Copy the rest of the application code
COPY . .

# Expose the port the app runs on
EXPOSE 5001

# Run the application
CMD ["node", "server.js"]
