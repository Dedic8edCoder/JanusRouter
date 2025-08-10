#!/bin/bash

# Kill existing processes
pkill -f janus 2>/dev/null
sleep 2

# Navigate to configs directory
cd janus-configs

# Start Janus with nohup to keep it running
nohup janus \
  --debug-level=4 \
  --interface=0.0.0.0 \
  --port-range=20000-20100 \
  --configs-folder="$(pwd)" \
  > ../janus.log 2>&1 &

echo "Janus Gateway started with PID: $!"
echo "Log file: janus.log"

# Wait and check if it's actually running
sleep 8

# Test if HTTP transport is working
if curl -s -f -X POST \
  -H "Content-Type: application/json" \
  -d '{"janus":"info","transaction":"startup"}' \
  http://localhost:8088/janus > /dev/null 2>&1; then
  echo "✅ Janus Gateway HTTP API is responding"
  exit 0
else
  echo "❌ Janus Gateway HTTP API not responding"
  exit 1
fi