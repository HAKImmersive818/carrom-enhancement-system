/**
 * Betting System
 * Round-based prediction system with point multiplier rewards
 */

class BettingSystem {
    constructor() {
        this.activeBets = new Map();
        this.betHistory = [];
        this.betId = 0;
        
        // Betting types
        this.betTypes = {
            MOST_POINTS: 'most_points',        // Who will score most points this round
            FIRST_PIECE: 'first_piece',        // Who will score the first piece
            PIECE_TYPE: 'piece_type',          // What type of piece will be scored most
            ROUND_WINNER: 'round_winner',      // Which team will win the round
            EXACT_SCORE: 'exact_score',        // Predict exact score range
            STREAK: 'streak',                  // Will player continue win streak
            PERFECT_ROUND: 'perfect_round'     // Will someone have a perfect round
        };
        
        // Multiplier rewards based on bet type and accuracy
        this.multipliers = {
            [this.betTypes.MOST_POINTS]: { base: 1.3, accurate: 1.5 },
            [this.betTypes.FIRST_PIECE]: { base: 1.2, accurate: 1.4 },
            [this.betTypes.PIECE_TYPE]: { base: 1.25, accurate: 1.4 },
            [this.betTypes.ROUND_WINNER]: { base: 1.3, accurate: 1.5 },
            [this.betTypes.EXACT_SCORE]: { base: 1.5, accurate: 2.0 },
            [this.betTypes.STREAK]: { base: 1.2, accurate: 1.3 },
            [this.betTypes.PERFECT_ROUND]: { base: 1.4, accurate: 1.8 }
        };
        
        // Confidence levels affect multiplier
        this.confidenceLevels = {
            LOW: 0.9,     // Reduce multiplier for low confidence
            MEDIUM: 1.0,  // Normal multiplier
            HIGH: 1.1,    // Increase multiplier for high confidence
            VERY_HIGH: 1.2 // Maximum increase for very high confidence
        };
        
        // Minimum players required for betting
        this.minPlayersForBetting = 2;
        
        // Betting windows
        this.bettingWindows = {
            PRE_ROUND: 30000,  // 30 seconds before round starts
            BETWEEN_TURNS: 15000 // 15 seconds between player turns
        };
    }

    // Start betting round
    startBettingRound(gameId, roundNumber, players, gameContext = {}) {
        const bettingRoundId = `bet_${++this.betId}_${gameId}_r${roundNumber}`;
        
        const bettingRound = {
            id: bettingRoundId,
            gameId,
            roundNumber,
            status: 'open',
            startTime: new Date(),
            endTime: new Date(Date.now() + this.bettingWindows.PRE_ROUND),
            players: players.map(p => ({
                id: p.id,
                name: p.name,
                team: p.team,
                currentScore: p.score,
                currentStreak: p.currentWinStreak || 0
            })),
            availableBets: this.generateAvailableBets(players, gameContext),
            bets: [],
            results: null,
            payouts: []
        };
        
        this.activeBets.set(bettingRoundId, bettingRound);
        
        return {
            bettingRoundId,
            availableBets: bettingRound.availableBets,
            timeRemaining: this.bettingWindows.PRE_ROUND,
            message: 'Betting round started! Place your predictions.'
        };
    }

    generateAvailableBets(players, gameContext) {
        const availableBets = [];
        
        // Most points bet
        availableBets.push({
            type: this.betTypes.MOST_POINTS,
            title: 'Who will score the most points this round?',
            description: 'Pick the player who will score the highest points',
            options: players.map(p => ({
                id: p.id,
                label: p.name,
                odds: this.calculateOdds(p, players, 'points')
            })),
            multiplier: this.multipliers[this.betTypes.MOST_POINTS],
            timeLimit: this.bettingWindows.PRE_ROUND
        });
        
        // First piece bet
        availableBets.push({
            type: this.betTypes.FIRST_PIECE,
            title: 'Who will score the first piece?',
            description: 'Predict who will pocket the first piece this round',
            options: players.map(p => ({
                id: p.id,
                label: p.name,
                odds: this.calculateOdds(p, players, 'first')
            })),
            multiplier: this.multipliers[this.betTypes.FIRST_PIECE],
            timeLimit: this.bettingWindows.BETWEEN_TURNS
        });
        
        // Piece type bet
        availableBets.push({
            type: this.betTypes.PIECE_TYPE,
            title: 'Which piece type will be scored most?',
            description: 'Predict the most frequently scored piece type',
            options: [
                { id: 'white', label: 'White pieces', odds: 2.0 },
                { id: 'black', label: 'Black pieces', odds: 2.2 },
                { id: 'red', label: 'Red piece (Queen)', odds: 4.0 }
            ],
            multiplier: this.multipliers[this.betTypes.PIECE_TYPE],
            timeLimit: this.bettingWindows.PRE_ROUND
        });
        
        // Round winner bet
        const teamA = players.filter(p => p.team === 'A');
        const teamB = players.filter(p => p.team === 'B');
        
        if (teamA.length > 0 && teamB.length > 0) {
            availableBets.push({
                type: this.betTypes.ROUND_WINNER,
                title: 'Which team will win this round?',
                description: 'Predict the team that will score more points',
                options: [
                    { 
                        id: 'A', 
                        label: `Team A (${teamA.map(p => p.name).join(', ')})`,
                        odds: this.calculateTeamOdds(teamA, teamB)
                    },
                    { 
                        id: 'B', 
                        label: `Team B (${teamB.map(p => p.name).join(', ')})`,
                        odds: this.calculateTeamOdds(teamB, teamA)
                    }
                ],
                multiplier: this.multipliers[this.betTypes.ROUND_WINNER],
                timeLimit: this.bettingWindows.PRE_ROUND
            });
        }
        
        // Perfect round bet
        availableBets.push({
            type: this.betTypes.PERFECT_ROUND,
            title: 'Will anyone have a perfect round?',
            description: 'Someone scores all their pieces in one turn',
            options: [
                { id: 'yes', label: 'Yes, someone will', odds: 5.0 },
                { id: 'no', label: 'No, nobody will', odds: 1.2 }
            ],
            multiplier: this.multipliers[this.betTypes.PERFECT_ROUND],
            timeLimit: this.bettingWindows.PRE_ROUND
        });
        
        return availableBets;
    }

    calculateOdds(player, allPlayers, type) {
        // Simple odds calculation based on current score and performance
        const totalScore = allPlayers.reduce((sum, p) => sum + p.currentScore, 0);
        const avgScore = totalScore / allPlayers.length;
        
        let playerStrength = 1.0;
        
        if (player.currentScore > avgScore) {
            playerStrength = 1.0 + (player.currentScore - avgScore) / avgScore * 0.5;
        } else if (player.currentScore < avgScore) {
            playerStrength = 1.0 - (avgScore - player.currentScore) / avgScore * 0.3;
        }
        
        // Adjust for streaks
        if (player.currentStreak > 2) {
            playerStrength *= 1.2;
        } else if (player.currentStreak < -2) {
            playerStrength *= 0.8;
        }
        
        // Convert strength to odds (inverse relationship)
        return Math.max(1.1, Math.min(5.0, 3.0 / playerStrength));
    }

    calculateTeamOdds(team, opposingTeam) {
        const teamScore = team.reduce((sum, p) => sum + p.currentScore, 0);
        const opposingScore = opposingTeam.reduce((sum, p) => sum + p.currentScore, 0);
        
        if (teamScore === opposingScore) return 2.0;
        
        const ratio = teamScore > opposingScore ? 
            teamScore / opposingScore : 
            opposingScore / teamScore;
        
        return teamScore > opposingScore ? 
            Math.max(1.1, 3.0 / ratio) : 
            Math.min(4.0, 1.5 * ratio);
    }

    // Place a bet
    placeBet(bettingRoundId, playerId, playerName, betData) {
        const bettingRound = this.activeBets.get(bettingRoundId);
        if (!bettingRound) {
            throw new Error('Betting round not found');
        }
        
        if (bettingRound.status !== 'open') {
            throw new Error('Betting is closed for this round');
        }
        
        if (new Date() > bettingRound.endTime) {
            throw new Error('Betting time has expired');
        }
        
        // Check if player already bet on this type
        const existingBet = bettingRound.bets.find(b => 
            b.playerId === playerId && b.betType === betData.betType
        );
        
        if (existingBet) {
            throw new Error('Already placed a bet of this type');
        }
        
        // Validate bet
        const availableBet = bettingRound.availableBets.find(b => b.type === betData.betType);
        if (!availableBet) {
            throw new Error('Invalid bet type');
        }
        
        const selectedOption = availableBet.options.find(o => o.id === betData.selection);
        if (!selectedOption) {
            throw new Error('Invalid bet selection');
        }
        
        // Create bet
        const bet = {
            betId: `${bettingRoundId}_${playerId}_${betData.betType}`,
            playerId,
            playerName,
            betType: betData.betType,
            selection: betData.selection,
            selectionLabel: selectedOption.label,
            confidence: betData.confidence || 'MEDIUM',
            odds: selectedOption.odds,
            baseMultiplier: availableBet.multiplier.base,
            timestamp: new Date(),
            resolved: false,
            won: null,
            payout: null
        };
        
        bettingRound.bets.push(bet);
        
        return {
            betId: bet.betId,
            message: 'Bet placed successfully!',
            bet: {
                type: betData.betType,
                selection: selectedOption.label,
                confidence: bet.confidence,
                potentialMultiplier: this.calculatePotentialMultiplier(bet, availableBet)
            }
        };
    }

    calculatePotentialMultiplier(bet, availableBet) {
        const baseMultiplier = availableBet.multiplier.base;
        const confidenceMultiplier = this.confidenceLevels[bet.confidence];
        const oddsMultiplier = Math.min(1.5, bet.odds / 2.0); // Higher odds = higher multiplier
        
        return Math.round((baseMultiplier * confidenceMultiplier * oddsMultiplier) * 100) / 100;
    }

    // Close betting for a round
    closeBetting(bettingRoundId) {
        const bettingRound = this.activeBets.get(bettingRoundId);
        if (!bettingRound) {
            throw new Error('Betting round not found');
        }
        
        bettingRound.status = 'closed';
        bettingRound.endTime = new Date();
        
        return {
            message: 'Betting closed',
            totalBets: bettingRound.bets.length,
            bettingRoundId
        };
    }

    // Resolve bets after round completion
    resolveBets(bettingRoundId, roundResults) {
        const bettingRound = this.activeBets.get(bettingRoundId);
        if (!bettingRound) {
            throw new Error('Betting round not found');
        }
        
        if (bettingRound.status === 'resolved') {
            return bettingRound.results;
        }
        
        bettingRound.status = 'resolved';
        bettingRound.results = roundResults;
        
        const payouts = [];
        
        // Resolve each bet
        bettingRound.bets.forEach(bet => {
            const isWinner = this.evaluateBet(bet, roundResults);
            bet.resolved = true;
            bet.won = isWinner;
            
            if (isWinner) {
                const availableBet = bettingRound.availableBets.find(b => b.type === bet.betType);
                const multiplier = this.calculateActualMultiplier(bet, availableBet, roundResults);
                
                bet.payout = {
                    multiplier,
                    source: 'betting_win',
                    betType: bet.betType,
                    confidence: bet.confidence
                };
                
                payouts.push({
                    playerId: bet.playerId,
                    playerName: bet.playerName,
                    multiplier,
                    betType: bet.betType,
                    selection: bet.selectionLabel,
                    confidence: bet.confidence
                });
            }
        });
        
        bettingRound.payouts = payouts;
        
        // Move to history
        this.betHistory.push({
            ...bettingRound,
            resolvedAt: new Date()
        });
        
        this.activeBets.delete(bettingRoundId);
        
        return {
            message: 'Bets resolved',
            winners: payouts,
            totalBets: bettingRound.bets.length,
            winnerCount: payouts.length
        };
    }

    evaluateBet(bet, roundResults) {
        switch (bet.betType) {
            case this.betTypes.MOST_POINTS:
                return roundResults.topScorer && roundResults.topScorer.playerId === bet.selection;
                
            case this.betTypes.FIRST_PIECE:
                return roundResults.firstPieceScorer && roundResults.firstPieceScorer.playerId === bet.selection;
                
            case this.betTypes.PIECE_TYPE:
                return roundResults.mostScoredPieceType === bet.selection;
                
            case this.betTypes.ROUND_WINNER:
                return roundResults.winningTeam === bet.selection;
                
            case this.betTypes.EXACT_SCORE:
                return this.isScoreInRange(roundResults.totalScore, bet.selection);
                
            case this.betTypes.STREAK:
                return this.evaluateStreakBet(bet, roundResults);
                
            case this.betTypes.PERFECT_ROUND:
                const hasPerfectRound = roundResults.players.some(p => p.perfectRound);
                return (bet.selection === 'yes') === hasPerfectRound;
                
            default:
                return false;
        }
    }

    calculateActualMultiplier(bet, availableBet, roundResults) {
        let multiplier = availableBet.multiplier.base;
        
        // Apply confidence modifier
        multiplier *= this.confidenceLevels[bet.confidence];
        
        // Check for exact prediction bonus
        if (this.isExactPrediction(bet, roundResults)) {
            multiplier = availableBet.multiplier.accurate;
        }
        
        return Math.round(multiplier * 100) / 100;
    }

    isExactPrediction(bet, roundResults) {
        // Additional accuracy checks for bonus multiplier
        switch (bet.betType) {
            case this.betTypes.MOST_POINTS:
                // Exact if they also predicted the score within 10%
                return roundResults.topScorer && 
                       roundResults.topScorer.playerId === bet.selection &&
                       bet.predictedScore && 
                       Math.abs(roundResults.topScorer.score - bet.predictedScore) <= roundResults.topScorer.score * 0.1;
                       
            case this.betTypes.ROUND_WINNER:
                // Exact if predicted winning margin
                return roundResults.winningTeam === bet.selection &&
                       bet.predictedMargin &&
                       Math.abs(roundResults.winningMargin - bet.predictedMargin) <= 10;
                       
            default:
                return false;
        }
    }

    // Get active betting rounds
    getActiveBettingRounds(gameId = null) {
        const rounds = Array.from(this.activeBets.values());
        
        if (gameId) {
            return rounds.filter(r => r.gameId === gameId);
        }
        
        return rounds.map(r => ({
            id: r.id,
            gameId: r.gameId,
            roundNumber: r.roundNumber,
            status: r.status,
            timeRemaining: Math.max(0, r.endTime - new Date()),
            totalBets: r.bets.length,
            availableBets: r.availableBets.length
        }));
    }

    // Get player betting history
    getPlayerBettingHistory(playerId, limit = 20) {
        const allBets = [];
        
        // Add bets from history
        this.betHistory.forEach(round => {
            const playerBets = round.bets.filter(b => b.playerId === playerId);
            playerBets.forEach(bet => allBets.push({
                ...bet,
                gameId: round.gameId,
                roundNumber: round.roundNumber,
                resolvedAt: round.resolvedAt
            }));
        });
        
        // Add active bets
        this.activeBets.forEach(round => {
            const playerBets = round.bets.filter(b => b.playerId === playerId);
            playerBets.forEach(bet => allBets.push({
                ...bet,
                gameId: round.gameId,
                roundNumber: round.roundNumber,
                status: 'active'
            }));
        });
        
        return allBets
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, limit);
    }

    // Get betting statistics
    getBettingStats(playerId = null) {
        if (playerId) {
            return this.getPlayerBettingStats(playerId);
        }
        
        // Global betting stats
        const totalRounds = this.betHistory.length;
        const totalBets = this.betHistory.reduce((sum, round) => sum + round.bets.length, 0);
        const totalWinners = this.betHistory.reduce((sum, round) => sum + round.payouts.length, 0);
        
        const winRate = totalBets > 0 ? (totalWinners / totalBets) * 100 : 0;
        
        // Most popular bet types
        const betTypeCounts = {};
        this.betHistory.forEach(round => {
            round.bets.forEach(bet => {
                betTypeCounts[bet.betType] = (betTypeCounts[bet.betType] || 0) + 1;
            });
        });
        
        return {
            totalRounds,
            totalBets,
            totalWinners,
            winRate: Math.round(winRate * 100) / 100,
            mostPopularBetTypes: Object.entries(betTypeCounts)
                .sort(([,a], [,b]) => b - a)
                .slice(0, 5)
                .map(([type, count]) => ({ type, count }))
        };
    }

    getPlayerBettingStats(playerId) {
        const playerBets = this.getPlayerBettingHistory(playerId, 1000);
        const resolvedBets = playerBets.filter(b => b.resolved);
        const wonBets = resolvedBets.filter(b => b.won);
        
        const winRate = resolvedBets.length > 0 ? (wonBets.length / resolvedBets.length) * 100 : 0;
        
        // Calculate average multiplier earned
        const totalMultiplier = wonBets.reduce((sum, bet) => sum + (bet.payout?.multiplier || 0), 0);
        const avgMultiplier = wonBets.length > 0 ? totalMultiplier / wonBets.length : 0;
        
        // Best bet type performance
        const betTypeStats = {};
        resolvedBets.forEach(bet => {
            if (!betTypeStats[bet.betType]) {
                betTypeStats[bet.betType] = { total: 0, won: 0 };
            }
            betTypeStats[bet.betType].total++;
            if (bet.won) betTypeStats[bet.betType].won++;
        });
        
        const bestBetType = Object.entries(betTypeStats)
            .map(([type, stats]) => ({
                type,
                winRate: (stats.won / stats.total) * 100,
                total: stats.total
            }))
            .sort((a, b) => b.winRate - a.winRate)[0];
        
        return {
            totalBets: playerBets.length,
            resolvedBets: resolvedBets.length,
            wonBets: wonBets.length,
            winRate: Math.round(winRate * 100) / 100,
            avgMultiplier: Math.round(avgMultiplier * 100) / 100,
            bestBetType: bestBetType || null,
            activeBets: playerBets.filter(b => !b.resolved).length
        };
    }
}

module.exports = BettingSystem;