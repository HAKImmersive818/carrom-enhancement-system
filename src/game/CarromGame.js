/**
 * Carrom Game Engine
 * Handles game rules, scoring, and game state management
 */

class CarromGame {
    constructor() {
        this.gameId = this.generateGameId();
        this.players = [];
        this.currentPlayerIndex = 0;
        this.gameState = 'waiting'; // waiting, playing, finished
        this.scores = {};
        this.rounds = [];
        this.currentRound = 1;
        this.pieces = this.initializePieces();
        this.pockets = ['NE', 'NW', 'SE', 'SW']; // Corner pockets
        this.multipliers = {}; // For bonuses from betting/minigames
        this.doubleNextPoint = {}; // playerId -> boolean for next point doubled
        this.gameStartTime = null;
        this.gameEndTime = null;
    }

    generateGameId() {
        return 'game_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    initializePieces() {
        return {
            white: { count: 9, value: 20, remaining: 9 },
            black: { count: 9, value: 10, remaining: 9 },
            red: { count: 1, value: 50, remaining: 1 } // Queen
        };
    }

    // Set double next point for a player
    setDoubleNextPoint(playerId) {
        this.doubleNextPoint[playerId] = true;
    }

    addPlayer(playerId, playerName, team = null) {
        if (this.players.length >= 4) {
            throw new Error('Maximum 4 players allowed');
        }

        const player = {
            id: playerId,
            name: playerName,
            team: team || (this.players.length < 2 ? 'A' : 'B'),
            score: 0,
            piecesScored: { white: 0, black: 0, red: 0 },
            multiplier: 1.0,
            isActive: false
        };

        this.players.push(player);
        this.scores[playerId] = 0;
        this.multipliers[playerId] = 1.0;

        return player;
    }

    startGame() {
        if (this.players.length < 2) {
            throw new Error('At least 2 players required to start game');
        }

        this.gameState = 'playing';
        this.gameStartTime = new Date();
        this.players[0].isActive = true;
        
        return {
            gameId: this.gameId,
            message: 'Game started',
            currentPlayer: this.players[0],
            gameState: this.getGameState()
        };
    }

    // Process piece scored from hardware sensor
    scorePiece(playerId, pieceColor, pocket) {
        if (this.gameState !== 'playing') {
            throw new Error('Game is not active');
        }

        const currentPlayer = this.getCurrentPlayer();
        if (currentPlayer.id !== playerId) {
            throw new Error('Not your turn');
        }

        if (!this.pieces[pieceColor] || this.pieces[pieceColor].remaining <= 0) {
            throw new Error('No more pieces of this color available');
        }

        // Calculate score with multiplier
        const baseScore = this.pieces[pieceColor].value;
        let multiplier = this.multipliers[playerId] || 1.0;
        let doubled = false;
        
        // Check for double next point bonus
        if (this.doubleNextPoint[playerId]) {
            multiplier = 2.0;
            doubled = true;
            delete this.doubleNextPoint[playerId]; // Reset after use
        }
        
        const finalScore = Math.floor(baseScore * multiplier);

        // Update player score and pieces
        currentPlayer.score += finalScore;
        currentPlayer.piecesScored[pieceColor]++;
        this.pieces[pieceColor].remaining--;
        this.scores[playerId] += finalScore;

        // Reset multiplier after use
        this.multipliers[playerId] = 1.0;
        currentPlayer.multiplier = 1.0;

        // Record the scoring event
        const scoringEvent = {
            playerId,
            playerName: currentPlayer.name,
            pieceColor,
            pocket,
            baseScore,
            multiplier,
            finalScore,
            doubled,
            timestamp: new Date(),
            round: this.currentRound
        };

        // Add to current round or create new round
        if (!this.rounds[this.currentRound - 1]) {
            this.rounds[this.currentRound - 1] = [];
        }
        this.rounds[this.currentRound - 1].push(scoringEvent);

        // Check for game end conditions
        if (this.isGameComplete()) {
            this.endGame();
        } else {
            this.nextTurn();
        }

        return {
            scoringEvent,
            currentPlayer: this.getCurrentPlayer(),
            gameState: this.getGameState(),
            isGameComplete: this.gameState === 'finished'
        };
    }

    nextTurn() {
        // Mark current player inactive
        this.players[this.currentPlayerIndex].isActive = false;
        
        // Move to next player
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        
        // If we've completed a full round (all players had a turn)
        if (this.currentPlayerIndex === 0) {
            this.currentRound++;
        }
        
        // Mark next player active
        this.players[this.currentPlayerIndex].isActive = true;
    }

    getCurrentPlayer() {
        return this.players[this.currentPlayerIndex];
    }

    isGameComplete() {
        // Game ends when all pieces are scored or 10 rounds completed
        const totalPiecesRemaining = Object.values(this.pieces)
            .reduce((sum, piece) => sum + piece.remaining, 0);
        
        return totalPiecesRemaining === 0 || this.currentRound > 10;
    }

    endGame() {
        this.gameState = 'finished';
        this.gameEndTime = new Date();
        
        // Mark all players inactive
        this.players.forEach(player => player.isActive = false);
        
        // Calculate team scores
        const teamScores = this.calculateTeamScores();
        const winner = this.determineWinner(teamScores);
        
        return {
            gameId: this.gameId,
            winner,
            teamScores,
            finalScores: this.scores,
            gameState: this.getGameState(),
            duration: this.gameEndTime - this.gameStartTime
        };
    }

    calculateTeamScores() {
        const teamScores = { A: 0, B: 0 };
        
        this.players.forEach(player => {
            teamScores[player.team] += player.score;
        });
        
        return teamScores;
    }

    determineWinner(teamScores) {
        if (teamScores.A > teamScores.B) {
            return { team: 'A', score: teamScores.A };
        } else if (teamScores.B > teamScores.A) {
            return { team: 'B', score: teamScores.B };
        } else {
            return { team: 'tie', score: teamScores.A };
        }
    }

    // Apply multiplier bonus from minigames or betting
    applyMultiplier(playerId, multiplier, source = 'bonus') {
        if (this.players.find(p => p.id === playerId)) {
            this.multipliers[playerId] = multiplier;
            const player = this.players.find(p => p.id === playerId);
            player.multiplier = multiplier;
            
            return {
                playerId,
                multiplier,
                source,
                appliedAt: new Date()
            };
        }
        throw new Error('Player not found');
    }

    getGameState() {
        return {
            gameId: this.gameId,
            state: this.gameState,
            players: this.players,
            currentPlayer: this.gameState === 'playing' ? this.getCurrentPlayer() : null,
            scores: this.scores,
            pieces: this.pieces,
            currentRound: this.currentRound,
            totalRounds: this.rounds.length,
            doubleNextPoint: this.doubleNextPoint,
            gameStartTime: this.gameStartTime,
            gameEndTime: this.gameEndTime
        };
    }

    // Get game statistics
    getGameStats() {
        const teamScores = this.calculateTeamScores();
        const totalScore = Object.values(this.scores).reduce((sum, score) => sum + score, 0);
        
        return {
            gameId: this.gameId,
            teamScores,
            totalScore,
            roundsPlayed: this.rounds.length,
            piecesScored: {
                white: 9 - this.pieces.white.remaining,
                black: 9 - this.pieces.black.remaining,
                red: 1 - this.pieces.red.remaining
            },
            topScorer: this.players.reduce((top, player) => 
                player.score > (top?.score || 0) ? player : top, null),
            duration: this.gameEndTime ? 
                (this.gameEndTime - this.gameStartTime) / 1000 : null
        };
    }
}

module.exports = CarromGame;