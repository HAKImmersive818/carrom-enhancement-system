/**
 * Hardware Interface Manager
 * Handles communication between ESP32 hardware and game system
 */

const WebSocket = require('ws');
const EventEmitter = require('events');

class HardwareInterface extends EventEmitter {
    constructor(gameManager) {
        super();
        this.gameManager = gameManager;
        this.connectedDevices = new Map();
        this.server = null;
        this.port = 8080;
    }

    startServer() {
        this.server = new WebSocket.Server({ port: this.port });
        console.log(`Hardware WebSocket server started on port ${this.port}`);

        this.server.on('connection', (ws) => {
            console.log('Hardware device connected');
            
            ws.on('message', (data) => {
                try {
                    const message = JSON.parse(data);
                    this.handleHardwareMessage(ws, message);
                } catch (error) {
                    console.error('Invalid JSON from hardware:', error);
                }
            });

            ws.on('close', () => {
                console.log('Hardware device disconnected');
                this.removeDevice(ws);
            });

            ws.on('error', (error) => {
                console.error('Hardware WebSocket error:', error);
            });
        });
    }

    handleHardwareMessage(ws, message) {
        const { type, gameId, pieceColor, pocket, device } = message;

        switch (type) {
            case 'register':
                this.registerDevice(ws, device);
                break;

            case 'piece_scored':
                this.handlePieceScored(gameId, pieceColor, pocket);
                break;

            case 'calibration_data':
                this.handleCalibrationData(message);
                break;

            case 'hardware_status':
                this.handleStatusUpdate(message);
                break;

            default:
                console.log('Unknown hardware message type:', type);
        }
    }

    registerDevice(ws, deviceType) {
        const deviceId = `${deviceType}_${Date.now()}`;
        
        this.connectedDevices.set(deviceId, {
            ws,
            type: deviceType,
            connectedAt: new Date(),
            status: 'connected'
        });

        ws.deviceId = deviceId;
        
        // Send confirmation
        ws.send(JSON.stringify({
            type: 'registration_success',
            deviceId,
            message: 'Device registered successfully'
        }));

        console.log(`Device registered: ${deviceId} (${deviceType})`);
        this.emit('device_connected', { deviceId, deviceType });
    }

    removeDevice(ws) {
        if (ws.deviceId) {
            this.connectedDevices.delete(ws.deviceId);
            this.emit('device_disconnected', { deviceId: ws.deviceId });
        }
    }

    handlePieceScored(gameId, pieceColor, pocket) {
        try {
            const game = this.gameManager.getGame(gameId);
            if (!game) {
                console.error('Game not found for piece scoring:', gameId);
                return;
            }

            const currentPlayer = game.players.find(p => p.isActive);
            if (!currentPlayer) {
                console.error('No active player found for scoring');
                return;
            }

            // Process the scoring through game manager
            const result = this.gameManager.scorePiece(
                gameId, 
                currentPlayer.id, 
                pieceColor, 
                pocket
            );

            // Broadcast score update to all connected hardware
            this.broadcastToHardware({
                type: 'score_update',
                gameId,
                pieceColor,
                playerId: currentPlayer.id,
                playerName: currentPlayer.name,
                score: result.scoringEvent.finalScore,
                doubled: result.scoringEvent.doubled,
                teamScores: this.calculateTeamScores(result.gameState.players),
                currentPlayer: result.currentPlayer,
                gameComplete: result.isGameComplete
            });

            // Emit event for other systems
            this.emit('piece_scored', {
                gameId,
                pieceColor,
                player: currentPlayer,
                score: result.scoringEvent.finalScore,
                gameState: result.gameState
            });

            console.log(`Piece scored: ${pieceColor} by ${currentPlayer.name} for ${result.scoringEvent.finalScore} points`);

        } catch (error) {
            console.error('Error processing piece scoring:', error);
            
            // Send error to hardware
            this.broadcastToHardware({
                type: 'scoring_error',
                gameId,
                error: error.message
            });
        }
    }

    calculateTeamScores(players) {
        const teamScores = { A: 0, B: 0 };
        players.forEach(player => {
            teamScores[player.team] += player.score;
        });
        return teamScores;
    }

    handleCalibrationData(message) {
        // Store calibration data for color detection
        const { deviceId, colorData } = message;
        
        // Save calibration data (could be stored in database)
        console.log(`Calibration data received from ${deviceId}:`, colorData);
        
        // Acknowledge calibration
        const device = Array.from(this.connectedDevices.values())
            .find(d => d.ws.deviceId === deviceId);
        
        if (device) {
            device.ws.send(JSON.stringify({
                type: 'calibration_acknowledged',
                message: 'Calibration data saved successfully'
            }));
        }
    }

    handleStatusUpdate(message) {
        const { deviceId, status, batteryLevel, signalStrength } = message;
        
        if (this.connectedDevices.has(deviceId)) {
            const device = this.connectedDevices.get(deviceId);
            device.status = status;
            device.batteryLevel = batteryLevel;
            device.signalStrength = signalStrength;
            device.lastUpdate = new Date();
        }
    }

    // Send message to specific hardware device
    sendToDevice(deviceId, message) {
        const device = this.connectedDevices.get(deviceId);
        if (device && device.ws.readyState === WebSocket.OPEN) {
            device.ws.send(JSON.stringify(message));
            return true;
        }
        return false;
    }

    // Broadcast message to all connected hardware
    broadcastToHardware(message) {
        this.connectedDevices.forEach((device) => {
            if (device.ws.readyState === WebSocket.OPEN) {
                device.ws.send(JSON.stringify(message));
            }
        });
    }

    // Notify hardware of game events
    notifyGameStarted(gameState) {
        this.broadcastToHardware({
            type: 'game_started',
            gameId: gameState.gameId,
            players: gameState.players,
            currentPlayer: gameState.currentPlayer,
            teamScores: this.calculateTeamScores(gameState.players)
        });
    }

    notifyGameEnded(gameState, winner) {
        this.broadcastToHardware({
            type: 'game_ended',
            gameId: gameState.gameId,
            winner,
            finalScores: gameState.scores,
            teamScores: this.calculateTeamScores(gameState.players)
        });
    }

    notifyPlayerTurn(gameState) {
        this.broadcastToHardware({
            type: 'player_turn',
            gameId: gameState.gameId,
            player: gameState.currentPlayer,
            teamScores: this.calculateTeamScores(gameState.players)
        });
    }

    notifyBonusApplied(gameId, playerId, multiplier, source) {
        this.broadcastToHardware({
            type: 'bonus_applied',
            gameId,
            playerId,
            multiplier,
            source,
            message: `${multiplier}x bonus applied from ${source}!`
        });
    }

    // Get connected devices status
    getDeviceStatus() {
        const devices = [];
        this.connectedDevices.forEach((device, deviceId) => {
            devices.push({
                deviceId,
                type: device.type,
                status: device.status,
                connectedAt: device.connectedAt,
                lastUpdate: device.lastUpdate,
                batteryLevel: device.batteryLevel,
                signalStrength: device.signalStrength
            });
        });
        return devices;
    }

    // Get specific device
    getDevice(deviceId) {
        return this.connectedDevices.get(deviceId);
    }

    // Test hardware connection
    testHardware() {
        this.broadcastToHardware({
            type: 'test_connection',
            timestamp: new Date(),
            message: 'Hardware connection test'
        });
        
        return {
            connectedDevices: this.connectedDevices.size,
            devices: this.getDeviceStatus()
        };
    }

    stopServer() {
        if (this.server) {
            this.server.close();
            console.log('Hardware WebSocket server stopped');
        }
    }
}

module.exports = HardwareInterface;