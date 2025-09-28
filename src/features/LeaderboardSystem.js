/**
 * Leaderboard System
 * Manages rankings, statistics, and achievements
 */

const EloRatingSystem = require('./EloRatingSystem');

class LeaderboardSystem {
    constructor() {
        this.eloSystem = new EloRatingSystem();
        this.leaderboards = {
            daily: new Map(),
            weekly: new Map(),
            monthly: new Map(),
            allTime: new Map()
        };
        this.playerStats = new Map();
        this.achievements = new Map();
        this.seasonData = {
            current: 1,
            startDate: new Date(),
            endDate: null
        };
    }

    // Add or update player statistics
    updatePlayerStats(playerId, gameData) {
        const existing = this.playerStats.get(playerId) || this.createNewPlayerStats(playerId, gameData.playerName);
        
        // Update basic stats
        existing.gamesPlayed++;
        existing.totalScore += gameData.score;
        existing.averageScore = Math.round(existing.totalScore / existing.gamesPlayed);
        
        // Update game outcome
        if (gameData.won) {
            existing.wins++;
        } else if (gameData.tied) {
            existing.ties++;
        } else {
            existing.losses++;
        }
        
        // Update streaks
        if (gameData.won) {
            existing.currentWinStreak++;
            existing.currentLossStreak = 0;
            existing.longestWinStreak = Math.max(existing.longestWinStreak, existing.currentWinStreak);
        } else if (!gameData.tied) {
            existing.currentLossStreak++;
            existing.currentWinStreak = 0;
            existing.longestLossStreak = Math.max(existing.longestLossStreak, existing.currentLossStreak);
        }
        
        // Update high scores
        existing.highestSingleGame = Math.max(existing.highestSingleGame, gameData.score);
        if (gameData.piecesScored) {
            existing.totalPiecesScored.white += gameData.piecesScored.white || 0;
            existing.totalPiecesScored.black += gameData.piecesScored.black || 0;
            existing.totalPiecesScored.red += gameData.piecesScored.red || 0;
        }
        
        // Update time-based stats
        const now = new Date();
        existing.lastPlayed = now;
        this.updateTimeBasedStats(playerId, gameData, now);
        
        // Update rating
        if (gameData.ratingChange) {
            existing.currentRating = gameData.newRating;
            existing.highestRating = Math.max(existing.highestRating, gameData.newRating);
            existing.ratingHistory.push({
                rating: gameData.newRating,
                change: gameData.ratingChange,
                date: now,
                gameType: gameData.gameType || 'standard'
            });
            
            // Keep only last 100 rating history entries
            if (existing.ratingHistory.length > 100) {
                existing.ratingHistory = existing.ratingHistory.slice(-100);
            }
        }
        
        // Check for achievements
        this.checkAchievements(playerId, existing, gameData);
        
        this.playerStats.set(playerId, existing);
        this.updateLeaderboards(playerId, existing);
        
        return existing;
    }

    createNewPlayerStats(playerId, playerName) {
        return {
            playerId,
            playerName,
            gamesPlayed: 0,
            wins: 0,
            losses: 0,
            ties: 0,
            totalScore: 0,
            averageScore: 0,
            highestSingleGame: 0,
            currentRating: this.eloSystem.INITIAL_RATING,
            highestRating: this.eloSystem.INITIAL_RATING,
            currentWinStreak: 0,
            currentLossStreak: 0,
            longestWinStreak: 0,
            longestLossStreak: 0,
            totalPiecesScored: { white: 0, black: 0, red: 0 },
            achievements: [],
            ratingHistory: [],
            dailyStats: { date: new Date().toDateString(), gamesPlayed: 0, score: 0 },
            weeklyStats: { week: this.getWeekNumber(new Date()), gamesPlayed: 0, score: 0 },
            monthlyStats: { month: new Date().getMonth(), gamesPlayed: 0, score: 0 },
            firstPlayed: new Date(),
            lastPlayed: new Date(),
            favoriteGameMode: 'standard',
            perfectGames: 0,
            comebackWins: 0
        };
    }

    updateTimeBasedStats(playerId, gameData, date) {
        const stats = this.playerStats.get(playerId);
        const today = date.toDateString();
        const week = this.getWeekNumber(date);
        const month = date.getMonth();
        
        // Daily stats
        if (stats.dailyStats.date !== today) {
            stats.dailyStats = { date: today, gamesPlayed: 0, score: 0 };
        }
        stats.dailyStats.gamesPlayed++;
        stats.dailyStats.score += gameData.score;
        
        // Weekly stats
        if (stats.weeklyStats.week !== week) {
            stats.weeklyStats = { week, gamesPlayed: 0, score: 0 };
        }
        stats.weeklyStats.gamesPlayed++;
        stats.weeklyStats.score += gameData.score;
        
        // Monthly stats
        if (stats.monthlyStats.month !== month) {
            stats.monthlyStats = { month, gamesPlayed: 0, score: 0 };
        }
        stats.monthlyStats.gamesPlayed++;
        stats.monthlyStats.score += gameData.score;
    }

    updateLeaderboards(playerId, playerStats) {
        const today = new Date().toDateString();
        const week = this.getWeekNumber(new Date());
        const month = new Date().getMonth();
        
        // Daily leaderboard
        this.leaderboards.daily.set(playerId, {
            playerId,
            playerName: playerStats.playerName,
            score: playerStats.dailyStats.score,
            gamesPlayed: playerStats.dailyStats.gamesPlayed,
            rating: playerStats.currentRating,
            date: today
        });
        
        // Weekly leaderboard
        this.leaderboards.weekly.set(playerId, {
            playerId,
            playerName: playerStats.playerName,
            score: playerStats.weeklyStats.score,
            gamesPlayed: playerStats.weeklyStats.gamesPlayed,
            rating: playerStats.currentRating,
            week: week
        });
        
        // Monthly leaderboard
        this.leaderboards.monthly.set(playerId, {
            playerId,
            playerName: playerStats.playerName,
            score: playerStats.monthlyStats.score,
            gamesPlayed: playerStats.monthlyStats.gamesPlayed,
            rating: playerStats.currentRating,
            month: month
        });
        
        // All-time leaderboard
        this.leaderboards.allTime.set(playerId, {
            playerId,
            playerName: playerStats.playerName,
            totalScore: playerStats.totalScore,
            gamesPlayed: playerStats.gamesPlayed,
            wins: playerStats.wins,
            winRate: Math.round((playerStats.wins / playerStats.gamesPlayed) * 100),
            rating: playerStats.currentRating,
            highestRating: playerStats.highestRating,
            averageScore: playerStats.averageScore,
            achievements: playerStats.achievements.length
        });
    }

    // Get leaderboard by type and criteria
    getLeaderboard(type = 'allTime', sortBy = 'rating', limit = 50) {
        const leaderboard = this.leaderboards[type];
        if (!leaderboard) return [];
        
        const entries = Array.from(leaderboard.values());
        
        // Filter current period entries
        const filtered = this.filterCurrentPeriod(entries, type);
        
        // Sort by criteria
        filtered.sort((a, b) => {
            switch (sortBy) {
                case 'rating':
                    return b.rating - a.rating;
                case 'score':
                    return (b.score || b.totalScore) - (a.score || a.totalScore);
                case 'winRate':
                    return (b.winRate || 0) - (a.winRate || 0);
                case 'gamesPlayed':
                    return b.gamesPlayed - a.gamesPlayed;
                default:
                    return b.rating - a.rating;
            }
        });
        
        // Add rankings
        return filtered.slice(0, limit).map((entry, index) => ({
            rank: index + 1,
            ...entry,
            category: this.eloSystem.getRatingCategory(entry.rating)
        }));
    }

    filterCurrentPeriod(entries, type) {
        const now = new Date();
        
        switch (type) {
            case 'daily':
                const today = now.toDateString();
                return entries.filter(entry => entry.date === today);
                
            case 'weekly':
                const currentWeek = this.getWeekNumber(now);
                return entries.filter(entry => entry.week === currentWeek);
                
            case 'monthly':
                const currentMonth = now.getMonth();
                return entries.filter(entry => entry.month === currentMonth);
                
            case 'allTime':
            default:
                return entries;
        }
    }

    // Get player ranking in specific leaderboard
    getPlayerRank(playerId, type = 'allTime', sortBy = 'rating') {
        const leaderboard = this.getLeaderboard(type, sortBy, 1000);
        const playerIndex = leaderboard.findIndex(entry => entry.playerId === playerId);
        
        if (playerIndex === -1) return null;
        
        return {
            rank: playerIndex + 1,
            totalPlayers: leaderboard.length,
            percentile: Math.round(((leaderboard.length - playerIndex) / leaderboard.length) * 100),
            entry: leaderboard[playerIndex]
        };
    }

    // Get top performers for different categories
    getTopPerformers() {
        const allTimePlayers = Array.from(this.playerStats.values());
        
        return {
            highestRated: this.getTopByField(allTimePlayers, 'currentRating', 5),
            mostWins: this.getTopByField(allTimePlayers, 'wins', 5),
            bestWinRate: allTimePlayers
                .filter(p => p.gamesPlayed >= 10)
                .sort((a, b) => (b.wins / b.gamesPlayed) - (a.wins / a.gamesPlayed))
                .slice(0, 5),
            longestWinStreak: this.getTopByField(allTimePlayers, 'longestWinStreak', 5),
            mostGamesPlayed: this.getTopByField(allTimePlayers, 'gamesPlayed', 5),
            highestSingleGame: this.getTopByField(allTimePlayers, 'highestSingleGame', 5),
            mostPiecesScored: allTimePlayers
                .sort((a, b) => {
                    const aTotal = a.totalPiecesScored.white + a.totalPiecesScored.black + a.totalPiecesScored.red;
                    const bTotal = b.totalPiecesScored.white + b.totalPiecesScored.black + b.totalPiecesScored.red;
                    return bTotal - aTotal;
                })
                .slice(0, 5)
        };
    }

    getTopByField(players, field, limit) {
        return players
            .sort((a, b) => b[field] - a[field])
            .slice(0, limit)
            .map(player => ({
                playerId: player.playerId,
                playerName: player.playerName,
                value: player[field],
                rating: player.currentRating
            }));
    }

    // Achievement system
    checkAchievements(playerId, playerStats, gameData) {
        const newAchievements = [];
        
        // First win
        if (playerStats.wins === 1 && !playerStats.achievements.includes('FIRST_WIN')) {
            newAchievements.push(this.createAchievement('FIRST_WIN', 'First Victory', 'Won your first game!'));
        }
        
        // Win streaks
        if (playerStats.currentWinStreak === 5 && !playerStats.achievements.includes('WIN_STREAK_5')) {
            newAchievements.push(this.createAchievement('WIN_STREAK_5', 'Hot Streak', 'Won 5 games in a row!'));
        }
        
        if (playerStats.currentWinStreak === 10 && !playerStats.achievements.includes('WIN_STREAK_10')) {
            newAchievements.push(this.createAchievement('WIN_STREAK_10', 'Unstoppable', 'Won 10 games in a row!'));
        }
        
        // Rating milestones
        const ratingCategory = this.eloSystem.getRatingCategory(playerStats.currentRating);
        const categoryAchievement = `RATING_${ratingCategory.category}`;
        if (!playerStats.achievements.includes(categoryAchievement)) {
            newAchievements.push(this.createAchievement(
                categoryAchievement, 
                `${ratingCategory.title} Player`, 
                `Reached ${ratingCategory.title} rating level!`
            ));
        }
        
        // Games played milestones
        const gamesMilestones = [10, 50, 100, 500, 1000];
        gamesMilestones.forEach(milestone => {
            const achievementId = `GAMES_${milestone}`;
            if (playerStats.gamesPlayed >= milestone && !playerStats.achievements.includes(achievementId)) {
                newAchievements.push(this.createAchievement(
                    achievementId, 
                    `${milestone} Games`, 
                    `Played ${milestone} games!`
                ));
            }
        });
        
        // Perfect games
        if (gameData.perfectGame) {
            playerStats.perfectGames++;
            if (!playerStats.achievements.includes('PERFECT_GAME')) {
                newAchievements.push(this.createAchievement('PERFECT_GAME', 'Perfect Game', 'Scored all your pieces!'));
            }
        }
        
        // Comeback wins
        if (gameData.comebackWin) {
            playerStats.comebackWins++;
            if (!playerStats.achievements.includes('COMEBACK_KING')) {
                newAchievements.push(this.createAchievement('COMEBACK_KING', 'Comeback King', 'Won from behind!'));
            }
        }
        
        // Add new achievements
        newAchievements.forEach(achievement => {
            playerStats.achievements.push(achievement.id);
            this.achievements.set(`${playerId}_${achievement.id}`, achievement);
        });
        
        return newAchievements;
    }

    createAchievement(id, title, description) {
        return {
            id,
            title,
            description,
            unlockedAt: new Date(),
            rarity: this.calculateAchievementRarity(id)
        };
    }

    calculateAchievementRarity(achievementId) {
        // Calculate rarity based on how many players have this achievement
        const totalPlayers = this.playerStats.size;
        const playersWithAchievement = Array.from(this.playerStats.values())
            .filter(player => player.achievements.includes(achievementId)).length;
        
        const percentage = totalPlayers > 0 ? (playersWithAchievement / totalPlayers) * 100 : 0;
        
        if (percentage < 1) return 'legendary';
        if (percentage < 5) return 'epic';
        if (percentage < 15) return 'rare';
        if (percentage < 50) return 'uncommon';
        return 'common';
    }

    // Get comprehensive player profile
    getPlayerProfile(playerId) {
        const stats = this.playerStats.get(playerId);
        if (!stats) return null;
        
        const ratingCategory = this.eloSystem.getRatingCategory(stats.currentRating);
        const nextLevel = this.eloSystem.getNextLevelRequirement(stats.currentRating);
        
        return {
            ...stats,
            category: ratingCategory,
            nextLevel: nextLevel,
            rankings: {
                overall: this.getPlayerRank(playerId, 'allTime', 'rating'),
                daily: this.getPlayerRank(playerId, 'daily', 'score'),
                weekly: this.getPlayerRank(playerId, 'weekly', 'score'),
                monthly: this.getPlayerRank(playerId, 'monthly', 'score')
            },
            recentAchievements: this.getPlayerAchievements(playerId).slice(-5),
            ratingVolatility: this.eloSystem.calculateRatingVolatility(stats.ratingHistory)
        };
    }

    getPlayerAchievements(playerId) {
        return Array.from(this.achievements.entries())
            .filter(([key]) => key.startsWith(playerId))
            .map(([, achievement]) => achievement)
            .sort((a, b) => b.unlockedAt - a.unlockedAt);
    }

    // Utility functions
    getWeekNumber(date) {
        const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
        const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
        return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
    }

    // Reset daily/weekly/monthly leaderboards
    resetPeriodLeaderboards() {
        const now = new Date();
        
        // Reset daily at midnight
        this.leaderboards.daily.clear();
        
        // Reset weekly on Monday
        if (now.getDay() === 1) { // Monday
            this.leaderboards.weekly.clear();
        }
        
        // Reset monthly on 1st
        if (now.getDate() === 1) {
            this.leaderboards.monthly.clear();
        }
    }

    // Export player data
    exportPlayerData(playerId) {
        const stats = this.playerStats.get(playerId);
        const achievements = this.getPlayerAchievements(playerId);
        
        return {
            playerStats: stats,
            achievements: achievements,
            exportDate: new Date()
        };
    }
}

module.exports = LeaderboardSystem;