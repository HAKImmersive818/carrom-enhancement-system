/**
 * Database Manager
 * Handles data persistence and retrieval
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class DatabaseManager {
    constructor(dbPath = 'carrom_app.db') {
        this.dbPath = path.join(__dirname, '..', dbPath);
        this.db = null;
        this.init();
    }

    async init() {
        return new Promise((resolve, reject) => {
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('Error opening database:', err);
                    reject(err);
                } else {
                    console.log('Connected to SQLite database');
                    this.createTables().then(resolve).catch(reject);
                }
            });
        });
    }

    async createTables() {
        const tables = [
            // Players table
            `CREATE TABLE IF NOT EXISTS players (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                last_login DATETIME,
                total_games INTEGER DEFAULT 0,
                wins INTEGER DEFAULT 0,
                losses INTEGER DEFAULT 0,
                ties INTEGER DEFAULT 0,
                current_rating INTEGER DEFAULT 1200,
                highest_rating INTEGER DEFAULT 1200,
                total_score INTEGER DEFAULT 0,
                achievements TEXT DEFAULT '[]'
            )`,
            
            // Games table
            `CREATE TABLE IF NOT EXISTS games (
                id TEXT PRIMARY KEY,
                status TEXT NOT NULL,
                start_time DATETIME,
                end_time DATETIME,
                winner_team TEXT,
                team_a_score INTEGER DEFAULT 0,
                team_b_score INTEGER DEFAULT 0,
                total_rounds INTEGER DEFAULT 0,
                game_data TEXT
            )`,
            
            // Game participants
            `CREATE TABLE IF NOT EXISTS game_participants (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                game_id TEXT,
                player_id TEXT,
                player_name TEXT,
                team TEXT,
                final_score INTEGER DEFAULT 0,
                pieces_scored TEXT DEFAULT '{}',
                rating_before INTEGER,
                rating_after INTEGER,
                rating_change INTEGER,
                FOREIGN KEY (game_id) REFERENCES games (id),
                FOREIGN KEY (player_id) REFERENCES players (id)
            )`,
            
            // Scoring events
            `CREATE TABLE IF NOT EXISTS scoring_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                game_id TEXT,
                player_id TEXT,
                round_number INTEGER,
                piece_color TEXT,
                piece_value INTEGER,
                multiplier REAL DEFAULT 1.0,
                final_score INTEGER,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (game_id) REFERENCES games (id),
                FOREIGN KEY (player_id) REFERENCES players (id)
            )`,
            
            // Minigame questions
            `CREATE TABLE IF NOT EXISTS minigame_questions (
                id TEXT PRIMARY KEY,
                category TEXT,
                question TEXT NOT NULL,
                options TEXT NOT NULL,
                correct_answer INTEGER,
                difficulty TEXT DEFAULT 'medium',
                time_limit INTEGER DEFAULT 20000,
                created_by TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                times_used INTEGER DEFAULT 0,
                success_rate REAL DEFAULT 0.0,
                explanation TEXT,
                image_url TEXT
            )`,
            
            // Minigame sessions
            `CREATE TABLE IF NOT EXISTS minigame_sessions (
                id TEXT PRIMARY KEY,
                game_id TEXT,
                organizer_id TEXT,
                start_time DATETIME,
                end_time DATETIME,
                questions_count INTEGER,
                winner_team TEXT,
                session_data TEXT,
                FOREIGN KEY (game_id) REFERENCES games (id)
            )`,
            
            // Betting rounds
            `CREATE TABLE IF NOT EXISTS betting_rounds (
                id TEXT PRIMARY KEY,
                game_id TEXT,
                round_number INTEGER,
                start_time DATETIME,
                end_time DATETIME,
                status TEXT DEFAULT 'open',
                total_bets INTEGER DEFAULT 0,
                winner_count INTEGER DEFAULT 0,
                round_data TEXT,
                FOREIGN KEY (game_id) REFERENCES games (id)
            )`,
            
            // Individual bets
            `CREATE TABLE IF NOT EXISTS bets (
                id TEXT PRIMARY KEY,
                betting_round_id TEXT,
                player_id TEXT,
                player_name TEXT,
                bet_type TEXT,
                selection TEXT,
                confidence TEXT DEFAULT 'MEDIUM',
                odds REAL,
                multiplier REAL,
                won BOOLEAN,
                payout_multiplier REAL,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (betting_round_id) REFERENCES betting_rounds (id),
                FOREIGN KEY (player_id) REFERENCES players (id)
            )`,
            
            // Achievements
            `CREATE TABLE IF NOT EXISTS player_achievements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                player_id TEXT,
                achievement_id TEXT,
                title TEXT,
                description TEXT,
                rarity TEXT DEFAULT 'common',
                unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (player_id) REFERENCES players (id)
            )`,
            
            // Hardware events
            `CREATE TABLE IF NOT EXISTS hardware_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_id TEXT,
                event_type TEXT,
                game_id TEXT,
                data TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,
            
            // System stats
            `CREATE TABLE IF NOT EXISTS system_stats (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                stat_type TEXT,
                stat_value TEXT,
                recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`
        ];

        for (const tableSQL of tables) {
            await this.runQuery(tableSQL);
        }
        
        console.log('Database tables created/verified');
    }

    runQuery(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ id: this.lastID, changes: this.changes });
                }
            });
        });
    }

    getQuery(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    allQuery(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    // Player management
    async savePlayer(playerData) {
        const sql = `INSERT OR REPLACE INTO players (
            id, name, email, last_login, total_games, wins, losses, ties,
            current_rating, highest_rating, total_score, achievements
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        
        const params = [
            playerData.id,
            playerData.name,
            playerData.email || null,
            new Date().toISOString(),
            playerData.totalGames || 0,
            playerData.wins || 0,
            playerData.losses || 0,
            playerData.ties || 0,
            playerData.currentRating || 1200,
            playerData.highestRating || 1200,
            playerData.totalScore || 0,
            JSON.stringify(playerData.achievements || [])
        ];
        
        return await this.runQuery(sql, params);
    }

    async getPlayer(playerId) {
        const sql = 'SELECT * FROM players WHERE id = ?';
        const player = await this.getQuery(sql, [playerId]);
        
        if (player) {
            player.achievements = JSON.parse(player.achievements || '[]');
        }
        
        return player;
    }

    async getTopPlayers(limit = 50, sortBy = 'current_rating') {
        const sql = `SELECT * FROM players ORDER BY ${sortBy} DESC LIMIT ?`;
        const players = await this.allQuery(sql, [limit]);
        
        return players.map(player => ({
            ...player,
            achievements: JSON.parse(player.achievements || '[]')
        }));
    }

    // Game management
    async saveGame(gameData) {
        const sql = `INSERT OR REPLACE INTO games (
            id, status, start_time, end_time, winner_team,
            team_a_score, team_b_score, total_rounds, game_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        
        const params = [
            gameData.gameId,
            gameData.state,
            gameData.gameStartTime?.toISOString(),
            gameData.gameEndTime?.toISOString(),
            null, // Will be updated when game ends
            0, 0, // Will be updated with final scores
            gameData.currentRound || 0,
            JSON.stringify(gameData)
        ];
        
        return await this.runQuery(sql, params);
    }

    async saveGameResult(gameState) {
        // Calculate team scores
        const teamAScore = gameState.players
            .filter(p => p.team === 'A')
            .reduce((sum, p) => sum + p.score, 0);
        
        const teamBScore = gameState.players
            .filter(p => p.team === 'B')
            .reduce((sum, p) => sum + p.score, 0);
        
        const winnerTeam = teamAScore > teamBScore ? 'A' : 
                          teamBScore > teamAScore ? 'B' : 'tie';
        
        // Update game record
        const updateGameSql = `UPDATE games SET 
            status = 'finished',
            end_time = ?,
            winner_team = ?,
            team_a_score = ?,
            team_b_score = ?,
            total_rounds = ?,
            game_data = ?
            WHERE id = ?`;
        
        await this.runQuery(updateGameSql, [
            new Date().toISOString(),
            winnerTeam,
            teamAScore,
            teamBScore,
            gameState.currentRound,
            JSON.stringify(gameState),
            gameState.gameId
        ]);
        
        // Save participant data
        for (const player of gameState.players) {
            await this.saveGameParticipant(gameState.gameId, player, winnerTeam);
        }
    }

    async saveGameParticipant(gameId, player, winnerTeam) {
        const sql = `INSERT INTO game_participants (
            game_id, player_id, player_name, team, final_score,
            pieces_scored, rating_before, rating_after, rating_change
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        
        const won = (player.team === winnerTeam);
        
        const params = [
            gameId,
            player.id,
            player.name,
            player.team,
            player.score,
            JSON.stringify(player.piecesScored || {}),
            player.ratingBefore || 1200,
            player.ratingAfter || 1200,
            (player.ratingAfter || 1200) - (player.ratingBefore || 1200)
        ];
        
        return await this.runQuery(sql, params);
    }

    // Scoring events
    async saveScoringEvent(eventData) {
        const sql = `INSERT INTO scoring_events (
            game_id, player_id, round_number, piece_color,
            piece_value, multiplier, final_score, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        
        const params = [
            eventData.gameId,
            eventData.playerId,
            eventData.round,
            eventData.pieceColor,
            eventData.baseScore,
            eventData.multiplier,
            eventData.finalScore,
            eventData.timestamp.toISOString()
        ];
        
        return await this.runQuery(sql, params);
    }

    // Minigame questions
    async saveQuestion(questionData) {
        const sql = `INSERT OR REPLACE INTO minigame_questions (
            id, category, question, options, correct_answer,
            difficulty, time_limit, created_by, times_used, success_rate
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        
        const params = [
            questionData.id,
            questionData.category,
            questionData.question,
            JSON.stringify(questionData.options),
            questionData.correctAnswer,
            questionData.difficulty,
            questionData.timeLimit,
            questionData.createdBy,
            questionData.timesUsed || 0,
            questionData.successRate || 0
        ];
        
        return await this.runQuery(sql, params);
    }

    async getQuestions(category = null, difficulty = null) {
        let sql = 'SELECT * FROM minigame_questions WHERE 1=1';
        const params = [];
        
        if (category) {
            sql += ' AND category = ?';
            params.push(category);
        }
        
        if (difficulty) {
            sql += ' AND difficulty = ?';
            params.push(difficulty);
        }
        
        sql += ' ORDER BY times_used ASC, created_at DESC';
        
        const questions = await this.allQuery(sql, params);
        return questions.map(q => ({
            ...q,
            options: JSON.parse(q.options)
        }));
    }

    // Statistics
    async getGameStats(days = 30) {
        const sql = `
            SELECT 
                COUNT(*) as total_games,
                AVG(team_a_score + team_b_score) as avg_score,
                MAX(team_a_score + team_b_score) as highest_score,
                AVG((julianday(end_time) - julianday(start_time)) * 24 * 60) as avg_duration_minutes
            FROM games 
            WHERE status = 'finished' 
            AND date(created_at) >= date('now', '-${days} days')
        `;
        
        return await this.getQuery(sql);
    }

    async getPlayerStats(playerId) {
        const sql = `
            SELECT 
                COUNT(*) as games_played,
                SUM(CASE WHEN (team = winner_team) THEN 1 ELSE 0 END) as wins,
                AVG(final_score) as avg_score,
                MAX(final_score) as best_score,
                AVG(rating_after) as current_rating
            FROM game_participants gp
            JOIN games g ON gp.game_id = g.id
            WHERE gp.player_id = ? AND g.status = 'finished'
        `;
        
        return await this.getQuery(sql, [playerId]);
    }

    // Achievements
    async saveAchievement(playerId, achievementData) {
        const sql = `INSERT INTO player_achievements (
            player_id, achievement_id, title, description, rarity
        ) VALUES (?, ?, ?, ?, ?)`;
        
        const params = [
            playerId,
            achievementData.id,
            achievementData.title,
            achievementData.description,
            achievementData.rarity
        ];
        
        return await this.runQuery(sql, params);
    }

    async getPlayerAchievements(playerId) {
        const sql = 'SELECT * FROM player_achievements WHERE player_id = ? ORDER BY unlocked_at DESC';
        return await this.allQuery(sql, [playerId]);
    }

    // Cleanup old data
    async cleanupOldData(daysToKeep = 90) {
        const tables = [
            'hardware_events',
            'scoring_events'
        ];
        
        for (const table of tables) {
            const sql = `DELETE FROM ${table} WHERE date(timestamp) < date('now', '-${daysToKeep} days')`;
            await this.runQuery(sql);
        }
        
        console.log(`Cleaned up data older than ${daysToKeep} days`);
    }

    // Export data
    async exportPlayerData(playerId) {
        const playerData = await this.getPlayer(playerId);
        const gameHistory = await this.allQuery(
            'SELECT * FROM game_participants WHERE player_id = ?', 
            [playerId]
        );
        const achievements = await this.getPlayerAchievements(playerId);
        
        return {
            player: playerData,
            gameHistory,
            achievements,
            exportDate: new Date().toISOString()
        };
    }

    close() {
        return new Promise((resolve) => {
            this.db.close((err) => {
                if (err) {
                    console.error('Error closing database:', err);
                } else {
                    console.log('Database connection closed');
                }
                resolve();
            });
        });
    }
}

module.exports = DatabaseManager;