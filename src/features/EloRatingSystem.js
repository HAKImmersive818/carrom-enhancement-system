/**
 * ELO Rating System for Carrom
 * Chess-like rating system adapted for Carrom gameplay
 */

class EloRatingSystem {
    constructor() {
        this.K_FACTOR = 32; // Standard K-factor for rating changes
        this.INITIAL_RATING = 1200; // Starting rating for new players
        this.MIN_RATING = 100; // Minimum possible rating
        this.MAX_RATING = 3000; // Maximum theoretical rating
        
        // Rating categories
        this.RATING_CATEGORIES = {
            BEGINNER: { min: 0, max: 800, title: "Novice", color: "#8B4513" },
            AMATEUR: { min: 801, max: 1200, title: "Amateur", color: "#CD853F" },
            INTERMEDIATE: { min: 1201, max: 1600, title: "Skilled", color: "#32CD32" },
            ADVANCED: { min: 1601, max: 2000, title: "Expert", color: "#1E90FF" },
            EXPERT: { min: 2001, max: 2400, title: "Master", color: "#9932CC" },
            MASTER: { min: 2401, max: 2800, title: "Grandmaster", color: "#FFD700" },
            GRANDMASTER: { min: 2801, max: 3000, title: "Legend", color: "#FF1493" }
        };
        
        // Performance bonuses/penalties
        this.PERFORMANCE_MODIFIERS = {
            PERFECT_GAME: 1.2, // All pieces scored
            QUEEN_BONUS: 1.1, // Scored the queen
            SHUTOUT: 1.3, // Opponent scored 0
            COMEBACK: 1.15, // Won from behind
            QUICK_WIN: 1.1, // Won in fewer rounds
            TRAINING_PENALTY: 0.8 // Practice games worth less
        };
    }

    // Calculate expected score using ELO formula
    calculateExpectedScore(playerRating, opponentRating) {
        const ratingDifference = opponentRating - playerRating;
        return 1 / (1 + Math.pow(10, ratingDifference / 400));
    }

    // Calculate new rating after a game
    calculateNewRating(playerRating, opponentRating, actualScore, gameContext = {}) {
        const expectedScore = this.calculateExpectedScore(playerRating, opponentRating);
        let kFactor = this.getKFactor(playerRating, gameContext);
        
        // Apply performance modifiers
        kFactor *= this.calculatePerformanceModifier(gameContext);
        
        const ratingChange = Math.round(kFactor * (actualScore - expectedScore));
        const newRating = Math.max(
            this.MIN_RATING, 
            Math.min(this.MAX_RATING, playerRating + ratingChange)
        );
        
        return {
            oldRating: playerRating,
            newRating: newRating,
            ratingChange: ratingChange,
            expectedScore: Math.round(expectedScore * 1000) / 1000,
            kFactor: Math.round(kFactor * 100) / 100
        };
    }

    // Get K-factor based on player rating and experience
    getKFactor(rating, gameContext) {
        let kFactor = this.K_FACTOR;
        
        // New players get higher K-factor for faster adjustment
        if (gameContext.gamesPlayed < 20) {
            kFactor = 40;
        } else if (gameContext.gamesPlayed < 50) {
            kFactor = 36;
        }
        
        // High-rated players get lower K-factor for stability
        if (rating > 2000) {
            kFactor = Math.max(16, kFactor * 0.5);
        } else if (rating > 1600) {
            kFactor = Math.max(24, kFactor * 0.75);
        }
        
        return kFactor;
    }

    // Calculate performance modifier based on game outcome
    calculatePerformanceModifier(gameContext) {
        let modifier = 1.0;
        
        if (gameContext.perfectGame) {
            modifier *= this.PERFORMANCE_MODIFIERS.PERFECT_GAME;
        }
        
        if (gameContext.scoredQueen) {
            modifier *= this.PERFORMANCE_MODIFIERS.QUEEN_BONUS;
        }
        
        if (gameContext.shutout) {
            modifier *= this.PERFORMANCE_MODIFIERS.SHUTOUT;
        }
        
        if (gameContext.comeback) {
            modifier *= this.PERFORMANCE_MODIFIERS.COMEBACK;
        }
        
        if (gameContext.quickWin) {
            modifier *= this.PERFORMANCE_MODIFIERS.QUICK_WIN;
        }
        
        if (gameContext.trainingMode) {
            modifier *= this.PERFORMANCE_MODIFIERS.TRAINING_PENALTY;
        }
        
        return modifier;
    }

    // Process team game ratings (2v2)
    calculateTeamRatings(teamA, teamB, teamAScore, teamBScore, gameContext = {}) {
        // Calculate average team ratings
        const avgRatingA = teamA.reduce((sum, player) => sum + player.rating, 0) / teamA.length;
        const avgRatingB = teamB.reduce((sum, player) => sum + player.rating, 0) / teamB.length;
        
        // Determine actual scores (1 for win, 0.5 for tie, 0 for loss)
        let actualScoreA, actualScoreB;
        if (teamAScore > teamBScore) {
            actualScoreA = 1;
            actualScoreB = 0;
        } else if (teamBScore > teamAScore) {
            actualScoreA = 0;
            actualScoreB = 1;
        } else {
            actualScoreA = 0.5;
            actualScoreB = 0.5;
        }
        
        // Calculate rating changes for each team
        const results = {
            teamA: [],
            teamB: []
        };
        
        // Process Team A players
        teamA.forEach(player => {
            const result = this.calculateNewRating(
                player.rating, 
                avgRatingB, 
                actualScoreA, 
                { ...gameContext, gamesPlayed: player.gamesPlayed || 0 }
            );
            results.teamA.push({
                playerId: player.id,
                playerName: player.name,
                ...result
            });
        });
        
        // Process Team B players
        teamB.forEach(player => {
            const result = this.calculateNewRating(
                player.rating, 
                avgRatingA, 
                actualScoreB, 
                { ...gameContext, gamesPlayed: player.gamesPlayed || 0 }
            );
            results.teamB.push({
                playerId: player.id,
                playerName: player.name,
                ...result
            });
        });
        
        return results;
    }

    // Get rating category for a player
    getRatingCategory(rating) {
        for (const [category, data] of Object.entries(this.RATING_CATEGORIES)) {
            if (rating >= data.min && rating <= data.max) {
                return {
                    category: category,
                    title: data.title,
                    color: data.color,
                    min: data.min,
                    max: data.max,
                    progress: ((rating - data.min) / (data.max - data.min)) * 100
                };
            }
        }
        return this.RATING_CATEGORIES.BEGINNER;
    }

    // Calculate rating requirements for next level
    getNextLevelRequirement(currentRating) {
        const currentCategory = this.getRatingCategory(currentRating);
        
        // Find next category
        const categories = Object.values(this.RATING_CATEGORIES);
        const currentIndex = categories.findIndex(cat => 
            currentRating >= cat.min && currentRating <= cat.max
        );
        
        if (currentIndex < categories.length - 1) {
            const nextCategory = categories[currentIndex + 1];
            return {
                nextTitle: nextCategory.title,
                requiredRating: nextCategory.min,
                pointsNeeded: nextCategory.min - currentRating,
                currentProgress: ((currentRating - currentCategory.min) / 
                                (currentCategory.max - currentCategory.min)) * 100
            };
        }
        
        return null; // Already at max level
    }

    // Generate player statistics
    generatePlayerStats(playerData) {
        const category = this.getRatingCategory(playerData.rating);
        const nextLevel = this.getNextLevelRequirement(playerData.rating);
        
        return {
            playerId: playerData.id,
            playerName: playerData.name,
            currentRating: playerData.rating,
            category: category,
            nextLevel: nextLevel,
            gamesPlayed: playerData.gamesPlayed || 0,
            wins: playerData.wins || 0,
            losses: playerData.losses || 0,
            ties: playerData.ties || 0,
            winRate: playerData.gamesPlayed > 0 ? 
                Math.round((playerData.wins / playerData.gamesPlayed) * 100) : 0,
            highestRating: playerData.highestRating || playerData.rating,
            ratingHistory: playerData.ratingHistory || []
        };
    }

    // Calculate provisional rating for new players
    calculateProvisionalRating(initialGames) {
        // For first few games, use performance-based rating
        if (initialGames.length === 0) return this.INITIAL_RATING;
        
        let totalPerformanceRating = 0;
        initialGames.forEach(game => {
            const opponentRating = game.opponentRating || this.INITIAL_RATING;
            const performanceRating = game.won ? 
                opponentRating + 400 : opponentRating - 400;
            totalPerformanceRating += performanceRating;
        });
        
        const avgPerformanceRating = totalPerformanceRating / initialGames.length;
        return Math.max(this.MIN_RATING, 
            Math.min(this.MAX_RATING, Math.round(avgPerformanceRating)));
    }

    // Rating volatility calculation (how stable a rating is)
    calculateRatingVolatility(ratingHistory, windowSize = 10) {
        if (ratingHistory.length < 2) return 0;
        
        const recentHistory = ratingHistory.slice(-windowSize);
        const ratings = recentHistory.map(entry => entry.rating);
        
        // Calculate standard deviation
        const mean = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
        const variance = ratings.reduce((sum, rating) => 
            sum + Math.pow(rating - mean, 2), 0) / ratings.length;
        
        return Math.sqrt(variance);
    }

    // Generate comprehensive rating report
    generateRatingReport(playerData, opponentData, gameResult) {
        const playerStats = this.generatePlayerStats(playerData);
        const opponentStats = this.generatePlayerStats(opponentData);
        
        const ratingChanges = this.calculateNewRating(
            playerData.rating,
            opponentData.rating,
            gameResult.actualScore,
            gameResult.gameContext
        );
        
        return {
            player: playerStats,
            opponent: opponentStats,
            ratingChanges: ratingChanges,
            gameContext: gameResult.gameContext,
            predictions: {
                winProbability: this.calculateExpectedScore(
                    playerData.rating, 
                    opponentData.rating
                ) * 100
            },
            recommendations: this.generateImprovementRecommendations(playerStats)
        };
    }

    generateImprovementRecommendations(playerStats) {
        const recommendations = [];
        
        if (playerStats.gamesPlayed < 10) {
            recommendations.push("Play more games to stabilize your rating");
        }
        
        if (playerStats.winRate < 40) {
            recommendations.push("Focus on basic techniques and practice more");
            recommendations.push("Try the training simulator to improve your skills");
        } else if (playerStats.winRate > 70) {
            recommendations.push("Challenge higher-rated opponents to improve faster");
            recommendations.push("Consider participating in tournaments");
        }
        
        if (playerStats.category.category === 'BEGINNER') {
            recommendations.push("Master the basic shot techniques");
            recommendations.push("Learn proper striker control");
        } else if (playerStats.category.category === 'INTERMEDIATE') {
            recommendations.push("Practice combination shots");
            recommendations.push("Study advanced positioning strategies");
        }
        
        return recommendations;
    }
}

module.exports = EloRatingSystem;