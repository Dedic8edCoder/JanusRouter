#!/bin/bash

echo "🚀 Starting Janus Gateway with HTTP transport..."

# Kill any existing Janus processes
pkill -f janus 2>/dev/null || true
sleep 2

# Set environment variables
export JANUS_DEBUG_LEVEL=4

# Start Janus with minimal configuration
cd janus-configs
janus --debug-level=4 --interface=127.0.0.1 --port-range=20000-20100 --configs-folder="$(pwd)" &

JANUS_PID=$!
echo "Started Janus Gateway with PID: $JANUS_PID"

# Wait a few seconds for startup
sleep 8

# Test connection
echo "Testing HTTP API connection..."
if curl -s -X POST -H "Content-Type: application/json" -d '{"janus":"info","transaction":"startup-test"}' http://localhost:8088/janus | grep -q "server_info\|version"; then
    echo "✅ Janus Gateway HTTP API is working on port 8088!"
else
    echo "❌ Janus Gateway HTTP API not responding"
fi

wait $JANUS_PID