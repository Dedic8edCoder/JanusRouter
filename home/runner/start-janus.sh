#!/bin/bash

# Kill any existing Janus process
pkill -f janus 2>/dev/null || true

# Create config directory
mkdir -p ~/janus-etc
cd ~/janus-etc

# Create main config
cat > janus.cfg << 'EOF'
general: {
	configs_folder = "."
	plugins_folder = "/nix/store/1hm7qns4p2h39k7vc6604ypnn5p38zq6-janus-gateway-1.2.2/lib/janus/plugins"
	transports_folder = "/nix/store/1hm7qns4p2h39k7vc6604ypnn5p38zq6-janus-gateway-1.2.2/lib/janus/transports"
	events_folder = "/nix/store/1hm7qns4p2h39k7vc6604ypnn5p38zq6-janus-gateway-1.2.2/lib/janus/events"
	loggers_folder = "/nix/store/1hm7qns4p2h39k7vc6604ypnn5p38zq6-janus-gateway-1.2.2/lib/janus/loggers"
	debug_level = 4
	debug_timestamps = false
	debug_colors = false
	log_to_stdout = true
	interface = "0.0.0.0"
	session_timeout = 60
}
EOF

# Create transport config
cat > janus.transport.http.jcfg << 'EOF'
general: {
	json = "indented"
	base_path = "/janus"
	http = true
	port = 8088
	interface = "0.0.0.0"
}
admin: {
	admin_base_path = "/admin"
	admin_http = false
}
cors: {
	cors_origins = "*"
}
EOF

# Start Janus
echo "Starting Janus Gateway..."
janus -C janus.cfg -F $(pwd) -o &

sleep 8

echo "Testing connection..."
curl -s http://localhost:8088/janus/info | head -5