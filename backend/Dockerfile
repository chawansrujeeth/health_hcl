# Use official Node.js base image
FROM node:20-alpine

# Set working directory inside container
WORKDIR /usr/src/app

# Copy dependency manifests and install prod deps
COPY package*.json ./
RUN npm ci --only=production

# Copy the rest of the backend source (excluding .env)
COPY . .

# Set environment to production mode
ENV NODE_ENV=production

# Expose the API port
EXPOSE 4000

# Start the Express server
CMD ["node", "src/server.js"]
