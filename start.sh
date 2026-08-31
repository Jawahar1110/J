#!/bin/bash
# Exit early if any command fails
set -e

# Start ML Service in the background
echo "Starting ML Service (gunicorn)..."
cd /app/ml-service
# Wait for the model if needed, then start gunicorn
gunicorn --bind 127.0.0.1:5050 --workers 1 --threads 4 app:app &
cd /app

# Start Node Backend in the foreground
echo "Starting Node Backend..."
cd /app/backend
# By default, use port 5000 if PORT is not set
export PORT=${PORT:-5000}
node src/server.js
