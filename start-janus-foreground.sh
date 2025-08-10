#!/bin/bash

# Kill any existing Janus processes
pkill -f janus 2>/dev/null
sleep 2

echo "🚀 Starting Janus Gateway in foreground mode..."

# Change to configs directory
cd janus-configs

# Run Janus with proper environment
export JANUS_LOG_LEVEL=4
export JANUS_DEBUG_LEVEL=4

# Start Janus Gateway
exec janus \
  --debug-level=4 \
  --interface=0.0.0.0 \
  --port-range=20000-20100 \
  --configs-folder="$(pwd)" \
  2>&1