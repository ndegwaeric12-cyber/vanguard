// ===================== server.js =====================
// This is the backend. It does two things:
//  1. Serve a simple status page to your browser (optional).
//  2. Relay commands from the frontend to the ESP32 robot.

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');  // frontend <-> backend WebSocket
const WebSocket = require('ws');          // backend  <-> ESP32 WebSocket client

// ---- Configuration ----
const ESP32_WS_URL = 'ws://192.168.1.100:81';  // ← CHANGE: IP of your ESP32
const HTTP_PORT = 3000;

// ---- Express & HTTP server ----
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Optional: serve a simple test page
app.get('/', (req, res) => {
    res.send('<h1>Robot Backend Running</h1>');
});

// ---- Connect to ESP32 WebSocket server ----
let espSocket = null;

function connectToESP32() {
    espSocket = new WebSocket(ESP32_WS_URL);

    espSocket.on('open', () => {
        console.log('[Backend] Connected to ESP32 robot');
    });

    espSocket.on('message', (data) => {
        // If the robot sends a status message, forward it to the frontend
        console.log('[Robot says]', data.toString());
        io.emit('robot_status', data.toString());
    });

    espSocket.on('close', () => {
        console.log('[Backend] Connection to robot lost. Retrying in 3s...');
        setTimeout(connectToESP32, 3000);
    });

    espSocket.on('error', (err) => {
        console.error('[Backend] ESP32 WebSocket error:', err.message);
    });
}

connectToESP32();

// ---- Frontend WebSocket commands ----
io.on('connection', (frontendSocket) => {
    console.log('[Backend] A browser connected');

    frontendSocket.on('robot_command', (command) => {
        console.log('[Backend] Received command from frontend:', command);

        // Forward the command to the ESP32 (if connected)
        if (espSocket && espSocket.readyState === WebSocket.OPEN) {
            espSocket.send(command);
            console.log('[Backend] Command sent to robot');
        } else {
            frontendSocket.emit('error', 'Robot is not connected');
        }
    });

    frontendSocket.on('disconnect', () => {
        console.log('[Backend] Browser disconnected');
    });
});

// ---- Start the backend ----
server.listen(HTTP_PORT, () => {
    console.log(`Backend listening on http://localhost:${HTTP_PORT}`);
});