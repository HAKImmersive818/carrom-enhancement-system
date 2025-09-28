/**
 * Game Manager
 * Manages multiple concurrent games and game sessions
 */

const CarromGame = require('./CarromGame');

class GameManager {
    constructor() {
        this.activeGames = new Map();
        this.gameHistory = [];
        this.playerSessions = new Map(); // playerId -> gameId
    }

    createGame(hostPlayerId, hostPlayerName) {
        const game = new CarromGame();
        game.addPlayer(hostPlayerId, hostPlayerName);
        
        this.activeGames.set(game.gameId, game);
        this.playerSessions.set(hostPlayerId, game.gameId);
        
        return {
            gameId: game.gameId,
            message: 'Game created successfully',
            game: game.getGameState()
        };
    }

    joinGame(gameId, playerId, playerName) {
        const game = this.activeGames.get(gameId);
        if (!game) {
            throw new Error('Game not found');
        }

        if (game.gameState !== 'waiting') {
            throw new Error('Game already started');
        }

        const player = game.addPlayer(playerId, playerName);
        this.playerSessions.set(playerId, gameId);
        
        return {
            gameId,
            player,
            message: 'Joined game successfully',
            game: game.getGameState()
        };
    }

    startGame(gameId, playerId) {
        const game = this.activeGames.get(gameId);
        if (!game) {
            throw new Error('Game not found');
        }

        // Check if player is in the game
        const isPlayerInGame = game.players.some(p => p.id === playerId);
        if (!isPlayerInGame) {
            throw new Error('Player not in this game');
        }

        return game.startGame();
    }

    scorePiece(gameId, playerId, pieceColor, pocket) {
        const game = this.activeGames.get(gameId);
        if (!game) {
            throw new Error('Game not found');
        }

        const result = game.scorePiece(playerId, pieceColor, pocket);
        
        // If game is complete, move to history
        if (result.isGameComplete) {
            this.gameHistory.push(game.getGameStats());
            this.activeGames.delete(gameId);
            
            // Clear player sessions
            game.players.forEach(player => {
                this.playerSessions.delete(player.id);
            });
        }
        
        return result;
    }

    getGame(gameId) {
        const game = this.activeGames.get(gameId);
        if (!game) {
            throw new Error('Game not found');
        }
        return game.getGameState();
    }

    getPlayerCurrentGame(playerId) {
        const gameId = this.playerSessions.get(playerId);
        if (!gameId) {
            return null;
        }
        
        const game = this.activeGames.get(gameId);
        return game ? game.getGameState() : null;
    }

    getActiveGames() {
        return Array.from(this.activeGames.values()).map(game => ({
            gameId: game.gameId,
            state: game.gameState,
            playerCount: game.players.length,
            currentRound: game.currentRound,
            startTime: game.gameStartTime
        }));
    }

    getGameHistory(limit = 50) {
        return this.gameHistory
            .slice(-limit)
            .reverse(); // Most recent first
    }

    applyBonus(gameId, playerId, multiplier, source) {
        const game = this.activeGames.get(gameId);
        if (!game) {
            throw new Error('Game not found');
        }
        
        return game.applyMultiplier(playerId, multiplier, source);
    }

    // Clean up inactive games (games that haven't had activity in 30 minutes)
    cleanupInactiveGames() {
        const now = new Date();
        const inactiveThreshold = 30 * 60 * 1000; // 30 minutes
        
        for (const [gameId, game] of this.activeGames) {
            const lastActivity = game.gameStartTime || new Date(0);
            if (now - lastActivity > inactiveThreshold && game.gameState === 'waiting') {
                // Move waiting games to history and clean up
                this.gameHistory.push(game.getGameStats());
                this.activeGames.delete(gameId);
                
                // Clear player sessions
                game.players.forEach(player => {
                    this.playerSessions.delete(player.id);
                });
            }
        }
    }

    getGameStats(gameId) {
        const game = this.activeGames.get(gameId);
        if (game) {
            return game.getGameStats();
        }
        
        // Check in history
        return this.gameHistory.find(g => g.gameId === gameId) || null;
    }
}

module.exports = GameManager;