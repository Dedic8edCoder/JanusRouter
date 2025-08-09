#!/bin/bash
echo "🚀 Starting Janus Gateway with proper configuration..."
cd janus-configs
nohup janus --configs-folder=. > ../janus.log 2>&1 &
echo "📡 Janus Gateway started on port 8089"