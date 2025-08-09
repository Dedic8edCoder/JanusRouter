#!/bin/bash

# Create Janus Gateway startup script
cd ~/janus-etc

# Copy all config files to all possible locations Janus might look
mkdir -p ~/.config/janus
cp *.cfg ~/.config/janus/ 2>/dev/null || true
cp *.jcfg ~/.config/janus/ 2>/dev/null || true

# Try to create configs in system location
sudo mkdir -p /etc/janus 2>/dev/null || true
sudo cp *.cfg /etc/janus/ 2>/dev/null || true
sudo cp *.jcfg /etc/janus/ 2>/dev/null || true

# Start Janus with explicit paths and configs
export JANUS_CONFIG_PATH=~/janus-etc
janus -C ~/janus-etc/janus.cfg -F ~/janus-etc -o