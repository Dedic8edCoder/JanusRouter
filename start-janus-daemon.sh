#!/bin/bash

echo "🚀 Starting Janus Gateway daemon with HTTP transport..."

# Kill any existing processes
pkill -f janus 2>/dev/null || true
sleep 3

# Create logs directory
mkdir -p logs

# Set working directory and environment
export JANUS_LOG_LEVEL=4
export JANUS_DEBUG_LEVEL=4
cd janus-configs

# Start Janus Gateway with proper configuration
echo "Starting Janus Gateway with HTTP transport on port 8088..."
nohup janus \
  --debug-level=4 \
  --interface=127.0.0.1 \
  --port-range=20000-20100 \
  --configs-folder="$(pwd)" \
  --daemon \
  --pidfile=../logs/janus.pid \
  --log-file=../logs/janus.log \
  > ../logs/janus_startup.log 2>&1 &

JANUS_PID=$!
echo "Janus Gateway started with PID: $JANUS_PID"

# Wait for startup
sleep 10

# Verify HTTP transport is running
echo "Testing HTTP API..."
for i in {1..5}; do
    if curl -s -X POST -H "Content-Type: application/json" \
       -d '{"janus":"info","transaction":"startup-verify"}' \
       http://127.0.0.1:8088/janus | grep -q "server_info"; then
        echo "✅ Janus Gateway HTTP API is operational on port 8088!"
        exit 0
    fi
    echo "Attempt $i/5: Waiting for HTTP transport..."
    sleep 3
done

echo "❌ HTTP transport not responding after 5 attempts"
echo "Checking logs..."
tail -20 ../logs/janus.log 2>/dev/null || echo "No logs found"
exit 1