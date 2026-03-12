FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source
COPY . .

# Create logs directory
RUN mkdir -p logs

EXPOSE 5501

CMD ["node", "src/server.js"]
