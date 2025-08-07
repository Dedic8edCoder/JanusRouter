#!/bin/bash

# Janus WebRTC Gateway Installation Script for Production
# This script installs Janus Gateway from source for optimal performance

set -e

echo "🚀 Installing Janus WebRTC Gateway for Production Use"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root
if [[ $EUID -eq 0 ]]; then
   print_error "This script should not be run as root for security reasons"
   exit 1
fi

# Update system packages
print_status "Updating system packages..."
sudo apt-get update -y

# Install dependencies
print_status "Installing Janus dependencies..."
sudo apt-get install -y \
    libmicrohttpd-dev \
    libjansson-dev \
    libnice-dev \
    libssl-dev \
    libsrtp2-dev \
    libsofia-sip-ua-dev \
    libglib2.0-dev \
    libopus-dev \
    libogg-dev \
    libcurl4-openssl-dev \
    libwebsockets-dev \
    pkg-config \
    gengetopt \
    automake \
    libtool \
    doxygen \
    graphviz \
    git \
    cmake \
    build-essential \
    sudo

# Create janus user if it doesn't exist
if ! id -u janus > /dev/null 2>&1; then
    print_status "Creating janus system user..."
    sudo useradd -r -s /bin/false janus
fi

# Set installation directory
JANUS_PREFIX="/opt/janus"
JANUS_SRC_DIR="/tmp/janus-gateway"

# Remove old source if exists
if [ -d "$JANUS_SRC_DIR" ]; then
    print_status "Removing old Janus source directory..."
    rm -rf "$JANUS_SRC_DIR"
fi

# Clone Janus Gateway repository
print_status "Downloading Janus Gateway source code..."
git clone https://github.com/meetecho/janus-gateway.git "$JANUS_SRC_DIR"
cd "$JANUS_SRC_DIR"

# Get the latest stable release
print_status "Checking out latest stable release..."
LATEST_TAG=$(git describe --tags --abbrev=0)
git checkout "$LATEST_TAG"
print_status "Using Janus Gateway version: $LATEST_TAG"

# Generate build configuration
print_status "Generating build configuration..."
sh autogen.sh

# Configure for production
print_status "Configuring Janus for production deployment..."
./configure \
    --prefix="$JANUS_PREFIX" \
    --enable-post-processing \
    --enable-docs \
    --disable-rabbitmq \
    --disable-mqtt \
    --disable-nanomsg \
    --enable-websockets \
    --enable-libsrtp2

# Build Janus
print_status "Compiling Janus Gateway (this may take a while)..."
make -j$(nproc)

# Install Janus
print_status "Installing Janus Gateway..."
sudo make install
sudo make configs

# Create necessary directories
print_status "Setting up Janus directories and permissions..."
sudo mkdir -p /var/log/janus
sudo mkdir -p /var/run/janus
sudo mkdir -p "$JANUS_PREFIX/share/janus/certs"

# Set proper ownership
sudo chown -R janus:janus /var/log/janus
sudo chown -R janus:janus /var/run/janus
sudo chown -R janus:janus "$JANUS_PREFIX/etc/janus"

# Generate SSL certificates for development/testing
print_status "Generating self-signed SSL certificates..."
sudo openssl req -x509 -newkey rsa:4096 \
    -keyout "$JANUS_PREFIX/share/janus/certs/mycert.key" \
    -out "$JANUS_PREFIX/share/janus/certs/mycert.pem" \
    -days 365 -nodes \
    -subj "/C=US/ST=Development/L=Local/O=TeleRoute/OU=WebRTC/CN=localhost"

sudo chown janus:janus "$JANUS_PREFIX/share/janus/certs/"*

# Create systemd service file
print_status "Creating systemd service..."
sudo tee /etc/systemd/system/janus.service > /dev/null <<EOF
[Unit]
Description=Janus WebRTC Gateway
After=network.target

[Service]
Type=simple
User=janus
Group=janus
ExecStart=$JANUS_PREFIX/bin/janus \\
    --daemon \\
    --pid-file=/var/run/janus/janus.pid \\
    --log-file=/var/log/janus/janus.log \\
    --interface=0.0.0.0 \\
    --configs-folder=$JANUS_PREFIX/etc/janus
ExecReload=/bin/kill -HUP \$MAINPID
KillMode=process
Restart=on-failure
RestartSec=2
PIDFile=/var/run/janus/janus.pid

[Install]
WantedBy=multi-user.target
EOF

# Configure Janus main configuration
print_status "Configuring Janus main settings..."
sudo tee "$JANUS_PREFIX/etc/janus/janus.jcfg" > /dev/null <<EOF
{
    "general": {
        "daemon": true,
        "pid_file": "/var/run/janus/janus.pid",
        "log_to_stdout": false,
        "log_to_file": "/var/log/janus/janus.log",
        "debug_level": 4,
        "debug_timestamps": true,
        "interface": "0.0.0.0",
        "plugins_folder": "$JANUS_PREFIX/lib/janus/plugins",
        "transports_folder": "$JANUS_PREFIX/lib/janus/transports",
        "events_folder": "$JANUS_PREFIX/lib/janus/events",
        "loggers_folder": "$JANUS_PREFIX/lib/janus/loggers"
    },
    "certificates": {
        "cert_pem": "$JANUS_PREFIX/share/janus/certs/mycert.pem",
        "cert_key": "$JANUS_PREFIX/share/janus/certs/mycert.key"
    },
    "media": {
        "rtp_port_range": "20000-40000",
        "ipv6": false
    },
    "nat": {
        "stun_server": "stun.l.google.com",
        "stun_port": 19302
    }
}
EOF

# Configure HTTP transport
print_status "Configuring HTTP transport..."
sudo tee "$JANUS_PREFIX/etc/janus/janus.transport.http.jcfg" > /dev/null <<EOF
{
    "general": {
        "http": true,
        "port": 8088,
        "interface": "0.0.0.0",
        "ip": "0.0.0.0",
        "https": true,
        "secure_port": 8089
    },
    "admin": {
        "admin_http": false
    },
    "cors": {
        "allow_origin": "*",
        "allow_methods": "GET, POST, OPTIONS",
        "allow_headers": "Content-Type"
    }
}
EOF

# Configure WebSocket transport
print_status "Configuring WebSocket transport..."
sudo tee "$JANUS_PREFIX/etc/janus/janus.transport.websockets.jcfg" > /dev/null <<EOF
{
    "general": {
        "ws": true,
        "ws_port": 8188,
        "ws_interface": "0.0.0.0",
        "ws_ip": "0.0.0.0",
        "wss": true,
        "wss_port": 8989
    },
    "admin": {
        "admin_ws": false
    }
}
EOF

# Set ownership for config files
sudo chown -R janus:janus "$JANUS_PREFIX/etc/janus"

# Configure firewall if ufw is available
if command -v ufw &> /dev/null; then
    print_status "Configuring firewall rules..."
    sudo ufw allow 8088/tcp comment "Janus HTTP API"
    sudo ufw allow 8089/tcp comment "Janus HTTPS API"
    sudo ufw allow 8188/tcp comment "Janus WebSocket"
    sudo ufw allow 8989/tcp comment "Janus Secure WebSocket"
    sudo ufw allow 20000:40000/udp comment "Janus RTP/RTCP Range"
fi

# Configure system limits
print_status "Configuring system limits for Janus..."
sudo tee -a /etc/security/limits.conf > /dev/null <<EOF

# Janus WebRTC Gateway limits
janus soft nofile 65536
janus hard nofile 65536
janus soft nproc 32768
janus hard nproc 32768
EOF

# Optimize kernel parameters
print_status "Optimizing kernel parameters..."
sudo tee -a /etc/sysctl.conf > /dev/null <<EOF

# Janus WebRTC Gateway optimizations
net.core.rmem_max = 134217728
net.core.wmem_max = 134217728
net.ipv4.udp_mem = 102400 873800 16777216
net.ipv4.udp_rmem_min = 8192
net.ipv4.udp_wmem_min = 8192
EOF

# Apply kernel parameters
sudo sysctl -p

# Enable and start Janus service
print_status "Enabling and starting Janus Gateway service..."
sudo systemctl daemon-reload
sudo systemctl enable janus
sudo systemctl start janus

# Wait a moment for service to start
sleep 3

# Check service status
if sudo systemctl is-active --quiet janus; then
    print_status "✅ Janus Gateway service is running successfully!"
else
    print_error "❌ Janus Gateway service failed to start"
    print_status "Checking service logs..."
    sudo journalctl -u janus --no-pager -l
    exit 1
fi

# Test API endpoint
print_status "Testing Janus API endpoint..."
if curl -s http://localhost:8088/janus/info > /dev/null; then
    print_status "✅ Janus API is responding!"
    curl -s http://localhost:8088/janus/info | jq . || curl -s http://localhost:8088/janus/info
else
    print_warning "⚠️ Janus API test failed - check configuration"
fi

# Cleanup
print_status "Cleaning up temporary files..."
rm -rf "$JANUS_SRC_DIR"

# Installation summary
echo ""
print_status "🎉 Janus WebRTC Gateway Installation Complete!"
echo ""
echo "📋 Installation Summary:"
echo "   • Installation Path: $JANUS_PREFIX"
echo "   • Configuration: $JANUS_PREFIX/etc/janus/"
echo "   • Logs: /var/log/janus/"
echo "   • HTTP API: http://localhost:8088/janus"
echo "   • HTTPS API: https://localhost:8089/janus"
echo "   • WebSocket: ws://localhost:8188"
echo "   • Secure WebSocket: wss://localhost:8989"
echo ""
echo "🔧 Service Management:"
echo "   • Start: sudo systemctl start janus"
echo "   • Stop: sudo systemctl stop janus"
echo "   • Status: sudo systemctl status janus"
echo "   • Logs: sudo journalctl -u janus -f"
echo ""
echo "⚠️ Next Steps:"
echo "   1. Update your application's Janus client configuration"
echo "   2. Configure NAT settings if behind a firewall"
echo "   3. Set up proper SSL certificates for production"
echo "   4. Configure SIP and video room plugins as needed"
echo ""
print_status "Installation completed successfully! 🚀"