/**
 * Main Server Application
 * Express.js server with WebSocket support and all features integrated
 */

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const bodyParser = require('body-parser');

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
        
        // Connected clients
        this.connectedClients = new Map();
        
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
        this.app.get('/api/minigame/:minigameId/status', this.getMinigameStatus.bind(this));
        
        // Betting routes
        this.app.post('/api/betting/:gameId/start', this.startBetting.bind(this));
        this.app.post('/api/betting/:bettingId/bet', this.placeBet.bind(this));
        this.app.get('/api/betting/active', this.getActiveBets.bind(this));
        this.app.get('/api/betting/player/:playerId/history', this.getBettingHistory.bind(this));
        this.app.get('/api/betting/stats', this.getBettingStats.bind(this));
        
        // Hardware routes
        this.app.get('/api/hardware/status', this.getHardwareStatus.bind(this));
        this.app.post('/api/hardware/test', this.testHardware.bind(this));
        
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
        this.hardwareInterface.startServer();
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
            const { playerId, pieceColor, pocket } = req.body;
            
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
            const { sortBy = 'rating', limit = 50 } = req.query;
            
            const leaderboard = this.leaderboard.getLeaderboard(type, sortBy, parseInt(limit));
            res.json(leaderboard);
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

    stop() {
        this.hardwareInterface.stopServer();
        this.server.close();
    }
}

module.exports = CarromServer;