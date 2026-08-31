# Stage 1: Build Frontend
FROM node:18-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Stage 2: Final Image
# nikolaik/python-nodejs provides a convenient image with both Python and Node.js
FROM nikolaik/python-nodejs:python3.10-nodejs18-slim
WORKDIR /app

# Install ML dependencies
COPY ml-service/requirements.txt ./ml-service/
RUN pip install --no-cache-dir -r ml-service/requirements.txt

# Install Backend dependencies
COPY backend/package*.json ./backend/
WORKDIR /app/backend
RUN npm install --production

# Copy all source files
WORKDIR /app
COPY ml-service/ ./ml-service/
COPY backend/ ./backend/

# Copy built frontend assets to where backend expects them
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Expose backend port
EXPOSE 5000

# Start script
COPY start.sh ./
RUN chmod +x start.sh

CMD ["./start.sh"]
