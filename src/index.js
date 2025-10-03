/**
 * Main Server Application
 * Express.js server with WebSocket support and all features integrated
 */

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
// const { SerialPort } = require('serialport');
// const Readline = require('@serialport/parser-readline');

// Import all modules
const GameManager = require('./game/GameManager');
const CarromBoardSimulator = require('./game/CarromBoardSimulator');
const HardwareInterface = require('./hardware/HardwareInterface');
const EloRatingSystem = require('./features/EloRatingSystem');
const LeaderboardSystem = require('./features/LeaderboardSystem');
const MinigameSystem = require('./features/MinigameSystem');
const BettingSystem = require('./features/BettingSystem');
const DatabaseManager = require('./api/DatabaseManager');

class CarromServer {
    constructor(port = 3000) {
        this.port = port;
        this.app = express();
        this.server = http.createServer(this.app);
        this.io = socketIo(this.server, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            }
        });
        
        // Initialize all systems
        this.gameManager = new GameManager();
        this.hardwareInterface = new HardwareInterface(this.gameManager);
        this.eloSystem = new EloRatingSystem();
        this.leaderboard = new LeaderboardSystem();
        this.minigames = new MinigameSystem();
        this.betting = new BettingSystem();
        this.database = new DatabaseManager();
        
        // Initialize serial port for Arduino communication
        this.initializeSerialPort();
        
        // Connected clients
        this.connectedClients = new Map();
        
        // Arduino message filtering
        this.lastArduinoMessage = null;
        
        // Demo questions
        this.demoQuiz = {
            question: "What is Yusuf's drink of choice?",
            options: ["masala chai", "water", "oreo milkshake", "salaam cola"],
            correct: 3 // salaam cola
        };
        
        this.demoBetting = {
            question: "Who will score most next round?",
            options: ["Player 1", "Player 2", "Player 3", "Player 4"],
            correct: 3 // Player 4
        };
        
        // Demo fact questions for social features (with correct answers)
        this.demoFactQuestions = [
            {
                id: "favorite_food",
                question: "What's your favorite food?",
                options: ["Pizza", "Biryani", "Sushi", "Burgers"],
                correct: 1 // Biryani
            },
            {
                id: "hobby",
                question: "What's your favorite hobby?",
                options: ["Reading", "Gaming", "Sports", "Music"],
                correct: 2 // Sports
            },
            {
                id: "dream_job",
                question: "What's your dream job?",
                options: ["Astronaut", "Chef", "Teacher", "Entrepreneur"],
                correct: 0 // Astronaut
            },
            {
                id: "superpower",
                question: "If you could have any superpower, what would it be?",
                options: ["Flight", "Invisibility", "Time travel", "Super strength"],
                correct: 2 // Time travel
            },
            {
                id: "favorite_season",
                question: "What's your favorite season?",
                options: ["Spring", "Summer", "Fall/Autumn", "Winter"],
                correct: 1 // Summer
            }
        ];
        
        // Pre-populated facts using leaderboard names
        this.prePopulatedFacts = [
            {
                playerId: "leader_1",
                playerName: "Muhammad Ali Khan",
                questionId: "favorite_food",
                answer: "Biryani",
                question: "What's your favorite food?",
                isCorrect: true,
                submittedAt: new Date(Date.now() - 86400000) // 1 day ago
            },
            {
                playerId: "leader_2", 
                playerName: "Fatima Begum",
                questionId: "hobby",
                answer: "Sports",
                question: "What's your favorite hobby?",
                isCorrect: true,
                submittedAt: new Date(Date.now() - 43200000) // 12 hours ago
            },
            {
                playerId: "leader_3",
                playerName: "Ahmed Hassan", 
                questionId: "dream_job",
                answer: "Astronaut",
                question: "What's your dream job?",
                isCorrect: true,
                submittedAt: new Date(Date.now() - 21600000) // 6 hours ago
            },
            {
                playerId: "leader_4",
                playerName: "Aisha Noor",
                questionId: "superpower",
                answer: "Time travel",
                question: "If you could have any superpower, what would it be?",
                isCorrect: true,
                submittedAt: new Date(Date.now() - 3600000) // 1 hour ago
            },
            {
                playerId: "leader_5",
                playerName: "Muhammad Ali Khan",
                questionId: "favorite_season",
                answer: "Summer",
                question: "What's your favorite season?",
                isCorrect: true,
                submittedAt: new Date(Date.now() - 1800000) // 30 minutes ago
            }
        ];
        
        // Store submitted facts
        this.playerFacts = new Map();
        
        this.setupMiddleware();
        this.setupRoutes();
        this.setupWebSocket();
        this.setupEventListeners();
    }

    setupMiddleware() {
        this.app.use(cors());
        this.app.use(bodyParser.json());
        this.app.use(bodyParser.urlencoded({ extended: true }));
        
        // Serve static files (for prototype.html)
        this.app.use(express.static('.'));
        
        // Logging middleware
        this.app.use((req, res, next) => {
            console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
            next();
        });
    }

    setupRoutes() {
        // Root route
        this.app.get('/', (req, res) => {
            try {
                const filePath = path.join(__dirname, '..', 'prototype.html');
                console.log(`Serving file: ${filePath}`);
                res.sendFile(filePath, (err) => {
                    if (err) {
                        console.error('Error serving file:', err);
                        res.status(500).send('Error loading page');
                    }
                });
            } catch (error) {
                console.error('Route error:', error);
                res.status(500).send('Server error');
            }
        });

        // Game routes
        this.app.post('/api/game/create', this.createGame.bind(this));
        this.app.post('/api/game/:gameId/join', this.joinGame.bind(this));
        this.app.post('/api/game/:gameId/start', this.startGame.bind(this));
        this.app.get('/api/game/:gameId/status', this.getGameStatus.bind(this));
        this.app.post('/api/game/:gameId/score', this.scoreManual.bind(this));
        
        // Player routes
        this.app.get('/api/player/:playerId/profile', this.getPlayerProfile.bind(this));
        
        // Leaderboard routes
        this.app.get('/api/leaderboard/:type?', this.getLeaderboard.bind(this));
        this.app.get('/api/leaderboard/player/:playerId/rank', this.getPlayerRank.bind(this));
        this.app.get('/api/top-performers', this.getTopPerformers.bind(this));
        
        // Simulator routes
        this.app.post('/api/simulator/create', this.createSimulator.bind(this));
        this.app.post('/api/simulator/:simId/shoot', this.simulatorShoot.bind(this));
        this.app.get('/api/simulator/:simId/status', this.getSimulatorStatus.bind(this));
        
        // Minigame routes
        this.app.post('/api/minigame/organizer', this.addOrganizer.bind(this));
        this.app.post('/api/minigame/question', this.addQuestion.bind(this));
        this.app.get('/api/minigame/questions', this.getQuestions.bind(this));
        this.app.post('/api/minigame/:gameId/start', this.startMinigame.bind(this));
        this.app.post('/api/minigame/:minigameId/answer', this.submitAnswer.bind(this));
        this.app.post('/api/minigame/:minigameId/next', this.nextQuestion.bind(this));
        this.app.get('/api/minigame/:minigameId/status', this.getMinigameStatus.bind(this));
        
        // Betting routes
        this.app.post('/api/betting/:gameId/start', this.startBetting.bind(this));
        this.app.post('/api/betting/:bettingId/bet', this.placeBet.bind(this));
        this.app.get('/api/betting/active', this.getActiveBets.bind(this));
        this.app.get('/api/betting/player/:playerId/history', this.getBettingHistory.bind(this));
        
        // Social/Fact routes
        this.app.get('/api/facts/questions', this.getFactQuestions.bind(this));
        this.app.post('/api/facts/submit', this.submitPlayerFact.bind(this));
        this.app.get('/api/facts/player/:playerId', this.getPlayerFacts.bind(this));
        this.app.get('/api/facts/all', this.getAllFacts.bind(this));
        this.app.post('/api/facts/:factId/bonus', this.awardBonusPoints.bind(this));
        this.app.post('/api/facts/create', this.createCustomQuestion.bind(this));
        this.app.get('/api/betting/stats', this.getBettingStats.bind(this));
        
        // Quiz routes
        this.app.get('/api/quiz/question', this.getQuizQuestion.bind(this));
        this.app.post('/api/quiz/answer', this.submitQuizAnswer.bind(this));
        
        // Betting routes (additional)
        this.app.get('/api/betting/question', this.getBettingQuestion.bind(this));
        this.app.post('/api/betting/answer', this.submitBettingAnswer.bind(this));
        
        // Hardware routes
        this.app.post('/api/hardware/:deviceId/game', this.setHardwareGame.bind(this));
        this.app.get('/api/hardware/status', this.getHardwareStatus.bind(this));
        this.app.post('/api/hardware/test', this.testHardware.bind(this));
        
        // Arduino routes
        this.app.get('/api/arduino/status', this.getArduinoStatus.bind(this));
        this.app.post('/api/arduino/reconnect', this.reconnectArduino.bind(this));
        this.app.post('/api/arduino/simulate', (req, res) => {
            try {
                const { data } = req.body;
                console.log(`🎯 Simulating Arduino data: ${data}`);
                this.handleArduinoData(data, 'simulation');
                res.json({ success: true, message: 'Simulation sent' });
            } catch (error) {
                console.error('❌ Simulation error:', error);
                res.status(500).json({ error: error.message });
            }
        });
        
        // Statistics routes
        this.app.get('/api/stats/overview', this.getOverviewStats.bind(this));
        
        // Health check
        this.app.get('/api/health', (req, res) => {
            res.json({ 
                status: 'healthy', 
                timestamp: new Date(),
                uptime: process.uptime(),
                version: '1.0.0'
            });
        });
    }

    setupWebSocket() {
        this.io.on('connection', (socket) => {
            console.log(`Client connected: ${socket.id}`);
            
            socket.on('register', (data) => {
                this.connectedClients.set(socket.id, {
                    playerId: data.playerId,
                    playerName: data.playerName,
                    type: data.type || 'player',
                    connectedAt: new Date()
                });
                
                socket.emit('registered', { 
                    message: 'Successfully registered',
                    socketId: socket.id 
                });
                
                // Send current game state if player is in active game
                const currentGame = this.gameManager.getPlayerCurrentGame(data.playerId);
                if (currentGame) {
                    socket.emit('game_state', currentGame);
                }
            });
            
            socket.on('join_game', (data) => {
                socket.join(`game_${data.gameId}`);
            });
            
            socket.on('disconnect', () => {
                console.log(`Client disconnected: ${socket.id}`);
                this.connectedClients.delete(socket.id);
            });
        });
    }

    setupEventListeners() {
        // Hardware interface events
        this.hardwareInterface.on('piece_scored', (data) => {
            // Emit score_update event to all players in the game room (same format as manual scoring)
            this.io.to(`game_${data.gameId}`).emit('score_update', {
                scoringEvent: {
                    playerId: data.player.id,
                    playerName: data.player.name,
                    pieceColor: data.pieceColor,
                    pocket: 'hardware', // Indicate it came from hardware
                    baseScore: data.score,
                    multiplier: 1.0,
                    finalScore: data.score,
                    doubled: false,
                    timestamp: new Date(),
                    round: 1
                },
                currentPlayer: { id: data.player.id, name: data.player.name },
                gameState: data.gameState,
                isGameComplete: false
            });
            
            // Also emit the original piece_scored event for any other listeners
            this.io.to(`game_${data.gameId}`).emit('piece_scored', data);
            
            // Update player stats
            this.updatePlayerStats(data.player, {
                score: data.score,
                won: false, // Will be updated when game ends
                piecesScored: { [data.pieceColor]: 1 }
            });
        });
        
        this.hardwareInterface.on('device_connected', (data) => {
            this.io.emit('hardware_status', { 
                type: 'device_connected', 
                device: data 
            });
        });
        
        // Start hardware server
        // this.hardwareInterface.startServer(); // Temporarily disabled
    }

    initializeSerialPort() {
        this.arduinoConnected = false;
        this.simulationInterval = null;
        this.serialPort = null;
        this.reconnectInterval = null;
        
        console.log('🔌 Initializing Arduino connection system...');
        
        // Start with simulation mode
        this.startSimulation();
        
        // Try to connect to Arduino
        this.connectToArduino();
        
        // Set up periodic reconnection attempts
        this.reconnectInterval = setInterval(() => {
            if (!this.arduinoConnected) {
                console.log('🔄 Attempting to reconnect to Arduino...');
                this.connectToArduino();
            }
        }, 10000); // Try every 10 seconds
    }

    startSimulation() {
        if (this.simulationInterval) {
            clearInterval(this.simulationInterval);
        }
        
        console.log('🎮 Starting Arduino simulation mode');
        this.simulationInterval = setInterval(() => {
            if (!this.arduinoConnected) {
                const testData = `P1 -> BLACK | Scores: P1=${Math.floor(Math.random() * 10)} P2=${Math.floor(Math.random() * 10)}`;
                console.log(`Arduino simulation: ${testData}`);
                this.handleArduinoData(testData, 'simulation');
            }
        }, 5000);
    }

    stopSimulation() {
        if (this.simulationInterval) {
            clearInterval(this.simulationInterval);
            this.simulationInterval = null;
            console.log('🛑 Stopped Arduino simulation');
        }
    }

    connectToArduino() {
        try {
            const { SerialPort } = require('serialport');
            const { ReadlineParser } = require('@serialport/parser-readline');
            
            // Close existing connection if any
            if (this.serialPort && this.serialPort.isOpen) {
                this.serialPort.close();
            }
            
            this.serialPort = new SerialPort({ 
                path: 'COM3', 
                baudRate: 9600,
                autoOpen: false
            });
            
            this.serialPort.open((err) => {
                if (err) {
                    console.log('❌ Arduino not connected on COM3:', err.message);
                    this.arduinoConnected = false;
                    return;
                }
                
                console.log('✅ Arduino connected successfully!');
                this.arduinoConnected = true;
                this.stopSimulation();
                
                // Notify clients about connection status
                this.io.emit('arduino_status', { 
                    connected: true, 
                    mode: 'hardware',
                    timestamp: new Date() 
                });
            });
            
            const parser = this.serialPort.pipe(new ReadlineParser({ delimiter: '\n' }));
            
            parser.on('data', (line) => {
                console.log(`🔍 RAW Arduino data received: "${line}" (length: ${line.length})`);
                console.log(`Arduino hardware: ${line}`);
                this.handleArduinoData(line.trim(), 'hardware');
            });

            // Add raw data listener to see if ANY bytes are coming through
            this.serialPort.on('data', (data) => {
                console.log(`📡 Raw bytes received: ${data.length} bytes: ${data.toString('hex')}`);
            });

            // Add a test after 5 seconds to simulate FSR data
            setTimeout(() => {
                console.log('🧪 Testing FSR simulation since no real data received...');
                this.handleArduinoData('FSR:150', 'simulation');
                this.handleArduinoData('FSR:300', 'simulation');
                this.handleArduinoData('FSR:500', 'simulation');
            }, 5000);

            this.serialPort.on('error', (err) => {
                console.error('🔌 Serial port error:', err.message);
                this.handleArduinoDisconnection();
            });

            this.serialPort.on('close', () => {
                console.log('🔌 Arduino disconnected');
                this.handleArduinoDisconnection();
            });
            
        } catch (error) {
            console.log('❌ Failed to initialize Arduino connection:', error.message);
            console.log('📡 Continuing with simulation mode');
            this.arduinoConnected = false;
        }
    }

    handleArduinoDisconnection() {
        this.arduinoConnected = false;
        this.startSimulation();
        
        // Notify clients about disconnection
        this.io.emit('arduino_status', { 
            connected: false, 
            mode: 'simulation',
            timestamp: new Date() 
        });
    }

    handleArduinoData(line, mode = 'unknown') {
        console.log(`Processing Arduino data (${mode}): ${line}`);
        console.log(`Raw data length: ${line.length}, first 20 chars: "${line.substring(0, 20)}"`);
        
        // Filter out duplicate messages
        if (line === this.lastArduinoMessage) {
            return; // Skip duplicate message
        }
        this.lastArduinoMessage = line;
        
        // Check for FSR (Force Sensor) data first
        // Expected formats: "FSR:512", "FORCE:512", "A0:512"
        const fsrMatch = line.match(/^(FSR|FORCE|A0):(\d+)$/i);
        if (fsrMatch) {
            const [, sensorType, value] = fsrMatch;
            const forceValue = parseInt(value);
            console.log(`🔧 FSR Reading: ${forceValue}`);
            
            // Emit FSR data to all connected clients
            const fsrData = { 
                value: forceValue,
                mode: mode,
                timestamp: new Date() 
            };
            this.io.emit('fsr_data', fsrData);
            console.log(`📡 Sent FSR data to ${this.io.engine.clientsCount} clients:`, fsrData);
            return; // FSR data processed, no need to check for scoring
        } else {
            // Debug: Check if line contains any FSR-related keywords
            if (line.toLowerCase().includes('fsr') || line.toLowerCase().includes('force') || line.toLowerCase().includes('a0')) {
                console.log(`⚠️  Found FSR-related data but didn't match pattern: "${line}"`);
            }
        }
        
        // Parse Arduino scoring data in both formats:
        // Format 1: "P1 -> BLACK | Scores: P1=1 P2=0"  
        // Format 2: "P1->NONE|P1=10,P2=0"
        
        let scoreMatch = line.match(/P(\d+) -> (\w+) \| Scores: (.+)/);
        if (!scoreMatch) {
            // Try the new format: P1->NONE|P1=10,P2=0
            scoreMatch = line.match(/P(\d+)->(\w+)\|(.+)/);
        }
        
        if (scoreMatch) {
            const [, playerNum, pieceColor, scoresStr] = scoreMatch;
            console.log(`Parsed: Player ${playerNum} scored ${pieceColor}`);
            
            // Only process if it's not "NONE" (no action)
            if (pieceColor.toUpperCase() !== 'NONE') {
                // Emit to all connected clients
                this.io.emit('arduino_data', { 
                    data: line, 
                    mode: mode,
                    parsed: {
                        player: parseInt(playerNum),
                        pieceColor: pieceColor.toLowerCase(),
                        scores: scoresStr
                    },
                    timestamp: new Date() 
                });
                
                console.log(`🎯 Sent scoring event: Player ${playerNum} scored ${pieceColor}`);
            } else {
                console.log(`⏸️  Ignored NONE action (no scoring event)`);
            }
        } else {
            console.log(`❓ Could not parse Arduino data: ${line}`);
        }
    }

    // Game API endpoints
    async createGame(req, res) {
        try {
            const { playerId, playerName } = req.body;
            const result = this.gameManager.createGame(playerId, playerName);
            
            // Save to database
            await this.database.saveGame(result.game);
            
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async joinGame(req, res) {
        try {
            const { gameId } = req.params;
            const { playerId, playerName } = req.body;
            
            const result = this.gameManager.joinGame(gameId, playerId, playerName);
            
            // Notify other players
            this.io.to(`game_${gameId}`).emit('player_joined', result);
            
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async startGame(req, res) {
        try {
            const { gameId } = req.params;
            const { playerId } = req.body;
            
            const result = this.gameManager.startGame(gameId, playerId);
            
            // Notify hardware
            this.hardwareInterface.notifyGameStarted(result.gameState);
            
            // Notify all players
            this.io.to(`game_${gameId}`).emit('game_started', result);
            
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getGameStatus(req, res) {
        try {
            const { gameId } = req.params;
            const gameState = this.gameManager.getGame(gameId);
            res.json(gameState);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async scoreManual(req, res) {
        try {
            const { gameId } = req.params;
            const { playerPosition, pieceColor, pocket } = req.body;
            
            // Get the actual player ID from position (1-4)
            const game = this.gameManager.activeGames.get(gameId);
            if (!game) {
                return res.status(400).json({ error: 'Game not found' });
            }
            
            if (playerPosition < 1 || playerPosition > game.players.length) {
                return res.status(400).json({ error: 'Invalid player position' });
            }
            
            const playerId = game.players[playerPosition - 1].id;
            
            const result = this.gameManager.scorePiece(gameId, playerId, pieceColor, pocket);
            
            // Notify all players
            this.io.to(`game_${gameId}`).emit('score_update', result);
            
            if (result.isGameComplete) {
                // Process end game ratings and stats
                await this.processGameEnd(gameId, result.gameState);
            }
            
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    // Leaderboard endpoints
    async getLeaderboard(req, res) {
        try {
            const { type = 'allTime' } = req.params;
            
            // Dummy leaderboard data with South Asian names
            const dummyLeaderboard = {
                allTime: [
                    { name: 'Muhammad Ali Khan', rating: 1850, wins: 45, totalGames: 60 },
                    { name: 'Fatima Begum', rating: 1820, wins: 42, totalGames: 58 },
                    { name: 'Ahmed Hassan', rating: 1780, wins: 38, totalGames: 55 },
                    { name: 'Aisha Noor', rating: 1750, wins: 35, totalGames: 52 },
                    { name: 'Omar Farooq', rating: 1720, wins: 32, totalGames: 50 },
                    { name: 'Zainab Malik', rating: 1690, wins: 30, totalGames: 48 },
                    { name: 'Hassan Iqbal', rating: 1660, wins: 28, totalGames: 45 },
                    { name: 'Maryam Siddiqui', rating: 1630, wins: 26, totalGames: 43 },
                    { name: 'Arjun Sharma', rating: 1600, wins: 24, totalGames: 40 },
                    { name: 'Priya Patel', rating: 1570, wins: 22, totalGames: 38 }
                ],
                today: [
                    { name: 'Yusuf Rahman', score: 250, gamesPlayed: 3 },
                    { name: 'Sara Ahmed', score: 220, gamesPlayed: 2 },
                    { name: 'Imran Khan', score: 200, gamesPlayed: 3 },
                    { name: 'Layla Hussain', score: 180, gamesPlayed: 2 },
                    { name: 'Tariq Mahmood', score: 160, gamesPlayed: 2 },
                    { name: 'Amina Javed', score: 140, gamesPlayed: 1 },
                    { name: 'Ravi Kumar', score: 120, gamesPlayed: 1 },
                    { name: 'Kavita Singh', score: 100, gamesPlayed: 1 }
                ]
            };
            
            res.json(dummyLeaderboard[type] || dummyLeaderboard.allTime);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getPlayerProfile(req, res) {
        try {
            const { playerId } = req.params;
            const profile = this.leaderboard.getPlayerProfile(playerId);
            
            if (!profile) {
                return res.status(404).json({ error: 'Player not found' });
            }
            
            res.json(profile);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getTopPerformers(req, res) {
        try {
            const topPerformers = this.leaderboard.getTopPerformers();
            res.json(topPerformers);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getPlayerRank(req, res) {
        try {
            const { playerId } = req.params;
            const { type = 'allTime', sortBy = 'rating' } = req.query;
            
            const rank = this.leaderboard.getPlayerRank(playerId, type, sortBy);
            if (!rank) {
                return res.status(404).json({ error: 'Player not found in rankings' });
            }
            
            res.json(rank);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    // Simulator endpoints
    async createSimulator(req, res) {
        try {
            const simulator = new CarromBoardSimulator();
            const simId = `sim_${Date.now()}`;
            
            // Store simulator instance (in production, use proper storage)
            this.simulators = this.simulators || new Map();
            this.simulators.set(simId, simulator);
            
            res.json({
                simulatorId: simId,
                boardState: simulator.getBoardState()
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async simulatorShoot(req, res) {
        try {
            const { simId } = req.params;
            const { power, angle } = req.body;
            
            const simulator = this.simulators?.get(simId);
            if (!simulator) {
                return res.status(404).json({ error: 'Simulator not found' });
            }
            
            const success = simulator.shootStriker(power, angle);
            res.json({
                success,
                message: success ? 'Shot initiated' : 'Cannot shoot while simulation running'
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getSimulatorStatus(req, res) {
        try {
            const { simId } = req.params;
            const simulator = this.simulators?.get(simId);
            
            if (!simulator) {
                return res.status(404).json({ error: 'Simulator not found' });
            }
            
            res.json(simulator.getBoardState());
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    // Minigame endpoints
    async addOrganizer(req, res) {
        try {
            const { userId, organizerName } = req.body;
            const result = this.minigames.addOrganizer(userId, organizerName);
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async addQuestion(req, res) {
        try {
            const { organizerId, questionData } = req.body;
            const result = this.minigames.addQuestion(organizerId, questionData);
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getQuestions(req, res) {
        try {
            const { organizerId, category } = req.query;
            const result = this.minigames.getQuestionBank(organizerId, category);
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async startMinigame(req, res) {
        try {
            const { gameId } = req.params;
            const { organizerId, settings } = req.body;
            
            const result = this.minigames.startMinigame(gameId, organizerId, settings);
            
            // Notify game participants
            this.io.to(`game_${gameId}`).emit('minigame_started', result);
            
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async submitAnswer(req, res) {
        try {
            const { minigameId } = req.params;
            const { playerId, playerName, team, answerIndex } = req.body;
            
            const result = this.minigames.submitAnswer(minigameId, playerId, playerName, team, answerIndex);
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async nextQuestion(req, res) {
        try {
            const { minigameId } = req.params;
            const { organizerId } = req.body;
            
            const result = this.minigames.nextQuestion(minigameId, organizerId);
            
            // If minigame ended, apply double next point bonus
            if (result.message === 'Minigame completed!') {
                const minigame = this.minigames.gameHistory.find(g => g.id === minigameId);
                if (minigame && minigame.results.winner && minigame.results.winner !== 'tie') {
                    const game = this.gameManager.activeGames.get(minigame.gameId);
                    if (game) {
                        // Set double next point for all players in the winning team
                        game.players.forEach(player => {
                            if (player.team === minigame.results.winner) {
                                game.setDoubleNextPoint(player.id);
                            }
                        });
                        // Broadcast to game room
                        this.io.to(`game_${minigame.gameId}`).emit('double_next_point', {
                            team: minigame.results.winner,
                            reason: 'minigame_win'
                        });
                    }
                }
            }
            
            // Notify participants
            this.io.to(`minigame_${minigameId}`).emit('question_changed', result);
            
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getMinigameStatus(req, res) {
        try {
            const { minigameId } = req.params;
            const status = this.minigames.getMinigameStatus(minigameId);
            
            if (!status) {
                return res.status(404).json({ error: 'Minigame not found' });
            }
            
            res.json(status);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    // Betting endpoints
    async startBetting(req, res) {
        try {
            const { gameId } = req.params;
            const { roundNumber, players } = req.body;
            
            const result = this.betting.startBettingRound(gameId, roundNumber, players);
            
            // Notify game participants
            this.io.to(`game_${gameId}`).emit('betting_started', result);
            
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async placeBet(req, res) {
        try {
            const { bettingId } = req.params;
            const { playerId, playerName, betData } = req.body;
            
            const result = this.betting.placeBet(bettingId, playerId, playerName, betData);
            res.json(result);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getActiveBets(req, res) {
        try {
            const { gameId } = req.query;
            const activeBets = this.betting.getActiveBettingRounds(gameId);
            res.json(activeBets);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getBettingHistory(req, res) {
        try {
            const { playerId } = req.params;
            const { limit = 20 } = req.query;
            
            const history = this.betting.getPlayerBettingHistory(playerId, parseInt(limit));
            res.json(history);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getBettingStats(req, res) {
        try {
            const { playerId } = req.query;
            const stats = this.betting.getBettingStats(playerId);
            res.json(stats);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    // Hardware endpoints
    async setHardwareGame(req, res) {
        try {
            const { deviceId } = req.params;
            const { gameId } = req.body;
            
            // Send game ID to the hardware device
            const device = this.hardwareInterface.getDevice(deviceId);
            if (device) {
                device.ws.send(JSON.stringify({
                    type: 'set_game',
                    gameId: gameId
                }));
                
                res.json({ success: true, message: `Game ID ${gameId} sent to device ${deviceId}` });
            } else {
                res.status(404).json({ error: 'Device not found' });
            }
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getHardwareStatus(req, res) {
        try {
            const status = this.hardwareInterface.getDeviceStatus();
            res.json(status);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async testHardware(req, res) {
        try {
            const result = this.hardwareInterface.testHardware();
            res.json(result);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    // Arduino management methods
    async getArduinoStatus(req, res) {
        try {
            const status = {
                connected: this.arduinoConnected,
                mode: this.arduinoConnected ? 'hardware' : 'simulation',
                port: 'COM3',
                timestamp: new Date()
            };
            res.json(status);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    async reconnectArduino(req, res) {
        try {
            console.log('🔄 Manual Arduino reconnection requested');
            this.connectToArduino();
            res.json({ 
                message: 'Arduino reconnection attempt initiated',
                timestamp: new Date()
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    // Utility methods
    async processGameEnd(gameId, gameState) {
        try {
            // Calculate ELO changes for all players
            const players = gameState.players;
            const teamA = players.filter(p => p.team === 'A');
            const teamB = players.filter(p => p.team === 'B');
            
            if (teamA.length > 0 && teamB.length > 0) {
                const teamAScore = teamA.reduce((sum, p) => sum + p.score, 0);
                const teamBScore = teamB.reduce((sum, p) => sum + p.score, 0);
                
                const eloResults = this.eloSystem.calculateTeamRatings(
                    teamA.map(p => ({ id: p.id, rating: p.rating || 1200 })),
                    teamB.map(p => ({ id: p.id, rating: p.rating || 1200 })),
                    teamAScore,
                    teamBScore
                );
                
                // Update player stats
                [...eloResults.teamA, ...eloResults.teamB].forEach(result => {
                    const player = players.find(p => p.id === result.playerId);
                    if (player) {
                        this.updatePlayerStats(player, {
                            score: player.score,
                            won: (player.team === 'A' && teamAScore > teamBScore) || 
                                 (player.team === 'B' && teamBScore > teamAScore),
                            tied: teamAScore === teamBScore,
                            newRating: result.newRating,
                            ratingChange: result.ratingChange,
                            piecesScored: player.piecesScored
                        });
                    }
                });
            }
            
            // Save game to database
            await this.database.saveGameResult(gameState);
            
        } catch (error) {
            console.error('Error processing game end:', error);
        }
    }

    updatePlayerStats(player, gameData) {
        this.leaderboard.updatePlayerStats(player.id, {
            playerName: player.name,
            ...gameData
        });
    }

    async getOverviewStats(req, res) {
        try {
            const stats = {
                activeGames: this.gameManager.getActiveGames().length,
                totalPlayers: this.leaderboard.playerStats.size,
                hardwareDevices: this.hardwareInterface.getDeviceStatus().length,
                activeBetting: this.betting.getActiveBettingRounds().length,
                activeMinigames: this.minigames.activeQuestions.size,
                uptime: process.uptime()
            };
            
            res.json(stats);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    start() {
        this.server.listen(this.port, () => {
            console.log(`🏆 Carrom Enhancement Server running on port ${this.port}`);
            console.log(`📡 WebSocket server ready for connections`);
            console.log(`🔧 Hardware interface running on port 8080`);
            console.log(`🎮 Game features: ELO Rating, Leaderboards, Minigames, Betting`);
            console.log(`🚀 Ready for Flutter integration!`);
        });
    }

    // Quiz methods
    async getQuizQuestion(req, res) {
        try {
            res.json(this.demoQuiz);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async submitQuizAnswer(req, res) {
        try {
            const { playerId, answerIndex } = req.body;
            const isCorrect = answerIndex === this.demoQuiz.correct;
            
            if (isCorrect) {
                // Find player's current game
                const gameId = this.gameManager.playerSessions.get(playerId);
                if (gameId) {
                    const game = this.gameManager.activeGames.get(gameId);
                    if (game) {
                        game.setDoubleNextPoint(playerId);
                        // Broadcast
                        this.io.to(`game_${gameId}`).emit('double_next_point', {
                            playerId,
                            reason: 'quiz_win'
                        });
                    }
                }
            }
            
            res.json({
                correct: isCorrect,
                message: isCorrect ? 'Congratulations you get a 2x powerup to your next point scored.' : 'Incorrect.'
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    // Betting methods
    async getBettingQuestion(req, res) {
        try {
            res.json(this.demoBetting);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async submitBettingAnswer(req, res) {
        try {
            const { playerId, answerIndex } = req.body;
            const isCorrect = answerIndex === this.demoBetting.correct;
            
            if (isCorrect) {
                // Find player's current game
                const gameId = this.gameManager.playerSessions.get(playerId);
                if (gameId) {
                    const game = this.gameManager.activeGames.get(gameId);
                    if (game) {
                        game.setDoubleNextPoint(playerId);
                        // Broadcast
                        this.io.to(`game_${gameId}`).emit('double_next_point', {
                            playerId,
                            reason: 'betting_win'
                        });
                    }
                }
            }
            
            res.json({
                correct: isCorrect,
                message: isCorrect ? 'Congratulations you get a 2x powerup to your next point scored.' : 'Incorrect.'
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    // Social/Fact methods
    async getFactQuestions(req, res) {
        try {
            res.json(this.demoFactQuestions);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async submitPlayerFact(req, res) {
        try {
            const { playerId, questionId, answer } = req.body;
            
            if (!this.playerFacts.has(playerId)) {
                this.playerFacts.set(playerId, []);
            }
            
            const facts = this.playerFacts.get(playerId);
            const existingFact = facts.find(f => f.questionId === questionId);
            
            if (existingFact) {
                existingFact.answer = answer;
                existingFact.submittedAt = new Date();
            } else {
                facts.push({
                    questionId,
                    answer,
                    submittedAt: new Date()
                });
            }
            
            res.json({ 
                success: true, 
                message: 'Fun fact submitted successfully!' 
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getPlayerFacts(req, res) {
        try {
            const { playerId } = req.params;
            const facts = this.playerFacts.get(playerId) || [];
            
            // Enrich with question details
            const enrichedFacts = facts.map(fact => {
                const question = this.demoFactQuestions.find(q => q.id === fact.questionId);
                return {
                    ...fact,
                    question: question ? question.question : 'Unknown question'
                };
            });
            
            res.json(enrichedFacts);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async getAllFacts(req, res) {
        try {
            const allFacts = [];
            
            // Add pre-populated facts
            allFacts.push(...this.prePopulatedFacts);
            
            // Add player-submitted facts
            for (const [playerId, facts] of this.playerFacts.entries()) {
                const enrichedFacts = facts.map(fact => {
                    const question = this.demoFactQuestions.find(q => q.id === fact.questionId);
                    return {
                        playerId,
                        playerName: `Player ${playerId.split('_')[1] || playerId}`,
                        ...fact,
                        question: question ? question.question : 'Unknown question',
                        isCorrect: question ? fact.answer === question.options[question.correct] : false
                    };
                });
                allFacts.push(...enrichedFacts);
            }
            
            res.json(allFacts);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async createCustomQuestion(req, res) {
        try {
            const { question, correctAnswer, wrongAnswers } = req.body;
            
            if (!question || !correctAnswer || !wrongAnswers || wrongAnswers.length !== 3) {
                return res.status(400).json({ error: 'Question, correct answer, and exactly 3 wrong answers required' });
            }
            
            const questionId = `custom_${Date.now()}`;
            const newQuestion = {
                id: questionId,
                question: question,
                options: [correctAnswer, ...wrongAnswers],
                correct: 0, // First option is always correct
                isCustom: true
            };
            
            this.demoFactQuestions.push(newQuestion);
            
            res.json({ 
                success: true, 
                questionId: questionId,
                message: 'Custom question created successfully' 
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async awardBonusPoints(req, res) {
        try {
            const { factId } = req.params;
            const { playerId, points, reason } = req.body;
            
            // Find the player's current game
            const gameId = this.gameManager.playerSessions.get(playerId);
            if (!gameId) {
                return res.status(400).json({ error: 'Player not in active game' });
            }
            
            const game = this.gameManager.activeGames.get(gameId);
            if (!game) {
                return res.status(400).json({ error: 'Game not found' });
            }
            
            // Add bonus points to player score
            const player = game.players.find(p => p.id === playerId);
            if (!player) {
                return res.status(400).json({ error: 'Player not found in game' });
            }
            
            player.score += points;
            game.scores[playerId] += points;
            
            // Broadcast score update with gameState
            this.io.to(`game_${gameId}`).emit('score_update', {
                playerName: player.name,
                score: points,
                type: 'bonus',
                reason: reason || 'Host awarded bonus points',
                gameState: game.getGameState()
            });
            
            res.json({ 
                success: true, 
                message: `Awarded ${points} bonus points to ${player.name}` 
            });
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    start() {
        this.server.listen(this.port, '0.0.0.0', () => {
            console.log(`🚀 Carrom Enhancement Server running on http://localhost:${this.port}`);
            console.log(`📡 WebSocket server on port ${this.port}`);
            console.log(`🔌 Serial port listening on COM3 for Arduino data`);
        });
        
        this.server.on('error', (err) => {
            console.error('Server error:', err);
        });
    }

    stop() {
        // Clean up Arduino connections
        if (this.reconnectInterval) {
            clearInterval(this.reconnectInterval);
        }
        if (this.simulationInterval) {
            clearInterval(this.simulationInterval);
        }
        if (this.serialPort && this.serialPort.isOpen) {
            this.serialPort.close();
        }
        
        this.hardwareInterface.stopServer();
        this.server.close();
        console.log('🛑 Server stopped and Arduino connections cleaned up');
    }
}

// Start the server if this file is run directly
if (require.main === module) {
    const server = new CarromServer(3000);
    server.start();
}

module.exports = CarromServer;