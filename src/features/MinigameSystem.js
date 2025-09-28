/**
 * Kahoot-style Minigame System
 * Trivia system with team bonuses and organizer controls
 */

class MinigameSystem {
    constructor() {
        this.activeQuestions = new Map();
        this.gameHistory = [];
        this.questionBank = new Map();
        this.organizers = new Set();
        this.minigameId = 0;
        
        // Default question categories
        this.categories = [
            'Carrom Rules',
            'Sports Trivia',
            'General Knowledge',
            'Mathematics',
            'Science',
            'History',
            'Geography',
            'Entertainment',
            'Custom'
        ];
        
        // Scoring system
        this.scoring = {
            correctAnswer: 100,
            speedBonus: 50, // Extra points for quick answers
            streakBonus: 25, // Bonus for consecutive correct answers
            participationPoints: 10
        };
        
        // Bonus multipliers for game winners
        this.bonusMultipliers = {
            first: 1.5,  // Team with most correct answers gets 1.5x next score
            second: 1.2, // Second place gets 1.2x
            participation: 1.1 // All other teams get 1.1x
        };
        
        this.initializeDefaultQuestions();
    }

    initializeDefaultQuestions() {
        // Add some default Carrom-related questions
        const defaultQuestions = [
            {
                category: 'Carrom Rules',
                question: 'How many white pieces are there in a standard Carrom game?',
                options: ['6', '8', '9', '12'],
                correctAnswer: 2,
                difficulty: 'easy',
                timeLimit: 15000
            },
            {
                category: 'Carrom Rules',
                question: 'What is the value of the red piece (Queen) in Carrom?',
                options: ['30 points', '40 points', '50 points', '60 points'],
                correctAnswer: 2,
                difficulty: 'easy',
                timeLimit: 15000
            },
            {
                category: 'Carrom Rules',
                question: 'What happens if you pocket the striker?',
                options: ['Lose turn', 'Lose points', 'Return a piece', 'All of the above'],
                correctAnswer: 3,
                difficulty: 'medium',
                timeLimit: 20000
            },
            {
                category: 'Sports Trivia',
                question: 'Which country is considered the birthplace of Carrom?',
                options: ['India', 'Sri Lanka', 'Bangladesh', 'Pakistan'],
                correctAnswer: 0,
                difficulty: 'medium',
                timeLimit: 15000
            },
            {
                category: 'Mathematics',
                question: 'If white pieces are worth 20 points each and there are 9 white pieces, what is the total value?',
                options: ['160', '180', '200', '220'],
                correctAnswer: 1,
                difficulty: 'easy',
                timeLimit: 20000
            }
        ];
        
        defaultQuestions.forEach((question, index) => {
            this.questionBank.set(`default_${index}`, {
                id: `default_${index}`,
                ...question,
                createdBy: 'system',
                createdAt: new Date(),
                timesUsed: 0,
                successRate: 0
            });
        });
    }

    // Organizer management
    addOrganizer(userId, organizerName) {
        this.organizers.add({
            id: userId,
            name: organizerName,
            addedAt: new Date(),
            questionsAdded: 0
        });
        
        return { success: true, message: 'Organizer access granted' };
    }

    removeOrganizer(userId) {
        const organizer = Array.from(this.organizers).find(org => org.id === userId);
        if (organizer) {
            this.organizers.delete(organizer);
            return { success: true, message: 'Organizer access revoked' };
        }
        return { success: false, message: 'Organizer not found' };
    }

    isOrganizer(userId) {
        return Array.from(this.organizers).some(org => org.id === userId);
    }

    // Question management
    addQuestion(organizerId, questionData) {
        if (!this.isOrganizer(organizerId)) {
            throw new Error('Only organizers can add questions');
        }
        
        const questionId = `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const question = {
            id: questionId,
            category: questionData.category || 'Custom',
            question: questionData.question,
            options: questionData.options,
            correctAnswer: questionData.correctAnswer,
            difficulty: questionData.difficulty || 'medium',
            timeLimit: questionData.timeLimit || 20000,
            createdBy: organizerId,
            createdAt: new Date(),
            timesUsed: 0,
            successRate: 0,
            explanation: questionData.explanation || null,
            imageUrl: questionData.imageUrl || null
        };
        
        // Validate question format
        if (!this.validateQuestion(question)) {
            throw new Error('Invalid question format');
        }
        
        this.questionBank.set(questionId, question);
        
        // Update organizer stats
        const organizer = Array.from(this.organizers).find(org => org.id === organizerId);
        if (organizer) {
            organizer.questionsAdded++;
        }
        
        return { questionId, message: 'Question added successfully' };
    }

    validateQuestion(question) {
        return (
            question.question && 
            question.options && 
            Array.isArray(question.options) && 
            question.options.length >= 2 && 
            question.options.length <= 6 &&
            question.correctAnswer >= 0 && 
            question.correctAnswer < question.options.length &&
            question.timeLimit > 5000 && 
            question.timeLimit <= 60000
        );
    }

    updateQuestion(organizerId, questionId, updates) {
        if (!this.isOrganizer(organizerId)) {
            throw new Error('Only organizers can update questions');
        }
        
        const question = this.questionBank.get(questionId);
        if (!question) {
            throw new Error('Question not found');
        }
        
        if (question.createdBy !== organizerId && question.createdBy !== 'system') {
            throw new Error('Can only update your own questions');
        }
        
        const updatedQuestion = { ...question, ...updates, updatedBy: organizerId, updatedAt: new Date() };
        
        if (!this.validateQuestion(updatedQuestion)) {
            throw new Error('Invalid question format');
        }
        
        this.questionBank.set(questionId, updatedQuestion);
        
        return { message: 'Question updated successfully' };
    }

    deleteQuestion(organizerId, questionId) {
        if (!this.isOrganizer(organizerId)) {
            throw new Error('Only organizers can delete questions');
        }
        
        const question = this.questionBank.get(questionId);
        if (!question) {
            throw new Error('Question not found');
        }
        
        if (question.createdBy !== organizerId && question.createdBy !== 'system') {
            throw new Error('Can only delete your own questions');
        }
        
        this.questionBank.delete(questionId);
        
        return { message: 'Question deleted successfully' };
    }

    // Start a minigame session
    startMinigame(gameId, organizerId, settings = {}) {
        if (!this.isOrganizer(organizerId)) {
            throw new Error('Only organizers can start minigames');
        }
        
        const minigameSessionId = `minigame_${++this.minigameId}_${Date.now()}`;
        
        const minigame = {
            id: minigameSessionId,
            gameId: gameId,
            organizerId: organizerId,
            status: 'active',
            startTime: new Date(),
            endTime: null,
            settings: {
                questionsCount: settings.questionsCount || 5,
                categories: settings.categories || ['Carrom Rules'],
                difficulty: settings.difficulty || 'mixed',
                timePerQuestion: settings.timePerQuestion || 20000,
                showCorrectAnswer: settings.showCorrectAnswer !== false,
                allowSkip: settings.allowSkip || false
            },
            questions: [],
            currentQuestionIndex: 0,
            participants: new Map(),
            teamScores: { A: 0, B: 0 },
            questionStartTime: null,
            responses: []
        };
        
        // Select questions for this minigame
        minigame.questions = this.selectQuestions(
            minigame.settings.questionsCount,
            minigame.settings.categories,
            minigame.settings.difficulty
        );
        
        this.activeQuestions.set(minigameSessionId, minigame);
        
        return {
            minigameId: minigameSessionId,
            message: 'Minigame started!',
            questionsCount: minigame.questions.length,
            settings: minigame.settings
        };
    }

    selectQuestions(count, categories, difficulty) {
        const availableQuestions = Array.from(this.questionBank.values())
            .filter(q => {
                const categoryMatch = categories.includes('all') || categories.includes(q.category);
                const difficultyMatch = difficulty === 'mixed' || q.difficulty === difficulty;
                return categoryMatch && difficultyMatch;
            });
        
        // Shuffle and select questions
        const shuffled = availableQuestions.sort(() => Math.random() - 0.5);
        return shuffled.slice(0, Math.min(count, shuffled.length));
    }

    // Present next question
    presentQuestion(minigameId) {
        const minigame = this.activeQuestions.get(minigameId);
        if (!minigame || minigame.status !== 'active') {
            throw new Error('Minigame not active');
        }
        
        if (minigame.currentQuestionIndex >= minigame.questions.length) {
            return this.endMinigame(minigameId);
        }
        
        const currentQuestion = minigame.questions[minigame.currentQuestionIndex];
        minigame.questionStartTime = new Date();
        
        // Update question usage stats
        const questionInBank = this.questionBank.get(currentQuestion.id);
        if (questionInBank) {
            questionInBank.timesUsed++;
        }
        
        return {
            questionNumber: minigame.currentQuestionIndex + 1,
            totalQuestions: minigame.questions.length,
            question: {
                id: currentQuestion.id,
                question: currentQuestion.question,
                options: currentQuestion.options,
                category: currentQuestion.category,
                difficulty: currentQuestion.difficulty,
                timeLimit: currentQuestion.timeLimit,
                imageUrl: currentQuestion.imageUrl
            },
            timeLimit: currentQuestion.timeLimit,
            startTime: minigame.questionStartTime
        };
    }

    // Submit answer
    submitAnswer(minigameId, playerId, playerName, team, answerIndex) {
        const minigame = this.activeQuestions.get(minigameId);
        if (!minigame || minigame.status !== 'active') {
            throw new Error('Minigame not active');
        }
        
        if (!minigame.questionStartTime) {
            throw new Error('No active question');
        }
        
        const currentQuestion = minigame.questions[minigame.currentQuestionIndex];
        const responseTime = new Date() - minigame.questionStartTime;
        
        // Check if time limit exceeded
        if (responseTime > currentQuestion.timeLimit) {
            throw new Error('Time limit exceeded');
        }
        
        // Check if player already answered this question
        const existingResponse = minigame.responses.find(r => 
            r.playerId === playerId && r.questionIndex === minigame.currentQuestionIndex
        );
        
        if (existingResponse) {
            throw new Error('Already answered this question');
        }
        
        // Calculate score
        const isCorrect = answerIndex === currentQuestion.correctAnswer;
        let score = 0;
        
        if (isCorrect) {
            score = this.scoring.correctAnswer;
            
            // Speed bonus (answered in first 25% of time limit)
            if (responseTime < currentQuestion.timeLimit * 0.25) {
                score += this.scoring.speedBonus;
            }
            
            // Check for streak bonus
            const playerResponses = minigame.responses.filter(r => r.playerId === playerId);
            const recentCorrect = playerResponses.slice(-2).every(r => r.isCorrect);
            if (recentCorrect && playerResponses.length >= 2) {
                score += this.scoring.streakBonus;
            }
        } else {
            score = this.scoring.participationPoints;
        }
        
        // Record response
        const response = {
            playerId,
            playerName,
            team,
            questionIndex: minigame.currentQuestionIndex,
            questionId: currentQuestion.id,
            selectedAnswer: answerIndex,
            correctAnswer: currentQuestion.correctAnswer,
            isCorrect,
            responseTime,
            score,
            timestamp: new Date()
        };
        
        minigame.responses.push(response);
        
        // Update team scores
        minigame.teamScores[team] += score;
        
        // Update participant stats
        if (!minigame.participants.has(playerId)) {
            minigame.participants.set(playerId, {
                playerId,
                playerName,
                team,
                totalScore: 0,
                correctAnswers: 0,
                totalResponses: 0,
                averageResponseTime: 0
            });
        }
        
        const participant = minigame.participants.get(playerId);
        participant.totalScore += score;
        participant.totalResponses++;
        if (isCorrect) participant.correctAnswers++;
        participant.averageResponseTime = (
            (participant.averageResponseTime * (participant.totalResponses - 1) + responseTime) / 
            participant.totalResponses
        );
        
        return {
            isCorrect,
            score,
            responseTime,
            correctAnswer: minigame.settings.showCorrectAnswer ? currentQuestion.correctAnswer : null,
            explanation: isCorrect || minigame.settings.showCorrectAnswer ? currentQuestion.explanation : null,
            teamScores: minigame.teamScores
        };
    }

    // Move to next question
    nextQuestion(minigameId, organizerId) {
        const minigame = this.activeQuestions.get(minigameId);
        if (!minigame || minigame.organizerId !== organizerId) {
            throw new Error('Unauthorized or minigame not found');
        }
        
        minigame.currentQuestionIndex++;
        minigame.questionStartTime = null;
        
        if (minigame.currentQuestionIndex >= minigame.questions.length) {
            return this.endMinigame(minigameId);
        }
        
        return { message: 'Ready for next question' };
    }

    // End minigame and calculate bonuses
    endMinigame(minigameId) {
        const minigame = this.activeQuestions.get(minigameId);
        if (!minigame) {
            throw new Error('Minigame not found');
        }
        
        minigame.status = 'completed';
        minigame.endTime = new Date();
        
        // Calculate final results
        const results = this.calculateMinigameResults(minigame);
        
        // Move to history
        this.gameHistory.push({
            ...minigame,
            results
        });
        
        this.activeQuestions.delete(minigameId);
        
        return {
            message: 'Minigame completed!',
            results,
            bonusMultipliers: this.determineBonusMultipliers(results)
        };
    }

    calculateMinigameResults(minigame) {
        const teamStats = {
            A: { correctAnswers: 0, totalScore: 0, participants: [] },
            B: { correctAnswers: 0, totalScore: 0, participants: [] }
        };
        
        // Calculate team statistics
        Array.from(minigame.participants.values()).forEach(participant => {
            const team = participant.team;
            teamStats[team].participants.push(participant);
            teamStats[team].correctAnswers += participant.correctAnswers;
            teamStats[team].totalScore += participant.totalScore;
        });
        
        // Determine winner
        const teamACorrect = teamStats.A.correctAnswers;
        const teamBCorrect = teamStats.B.correctAnswers;
        
        let winner, ranking;
        if (teamACorrect > teamBCorrect) {
            winner = 'A';
            ranking = [
                { team: 'A', correctAnswers: teamACorrect, score: teamStats.A.totalScore },
                { team: 'B', correctAnswers: teamBCorrect, score: teamStats.B.totalScore }
            ];
        } else if (teamBCorrect > teamACorrect) {
            winner = 'B';
            ranking = [
                { team: 'B', correctAnswers: teamBCorrect, score: teamStats.B.totalScore },
                { team: 'A', correctAnswers: teamACorrect, score: teamStats.A.totalScore }
            ];
        } else {
            winner = 'tie';
            ranking = [
                { team: 'A', correctAnswers: teamACorrect, score: teamStats.A.totalScore },
                { team: 'B', correctAnswers: teamBCorrect, score: teamStats.B.totalScore }
            ];
        }
        
        return {
            winner,
            ranking,
            teamStats,
            totalQuestions: minigame.questions.length,
            participantCount: minigame.participants.size,
            duration: minigame.endTime - minigame.startTime
        };
    }

    determineBonusMultipliers(results) {
        const bonuses = {};
        
        if (results.winner === 'tie') {
            bonuses['A'] = this.bonusMultipliers.participation;
            bonuses['B'] = this.bonusMultipliers.participation;
        } else {
            const firstPlace = results.ranking[0];
            const secondPlace = results.ranking[1];
            
            bonuses[firstPlace.team] = this.bonusMultipliers.first;
            bonuses[secondPlace.team] = this.bonusMultipliers.second;
        }
        
        return bonuses;
    }

    // Get minigame status
    getMinigameStatus(minigameId) {
        const minigame = this.activeQuestions.get(minigameId);
        if (!minigame) {
            // Check history
            const historical = this.gameHistory.find(g => g.id === minigameId);
            return historical || null;
        }
        
        return {
            id: minigame.id,
            status: minigame.status,
            currentQuestion: minigame.currentQuestionIndex + 1,
            totalQuestions: minigame.questions.length,
            participants: Array.from(minigame.participants.values()),
            teamScores: minigame.teamScores,
            timeRemaining: minigame.questionStartTime ? 
                Math.max(0, minigame.questions[minigame.currentQuestionIndex].timeLimit - 
                (new Date() - minigame.questionStartTime)) : null
        };
    }

    // Get question bank summary
    getQuestionBank(organizerId = null, category = null) {
        let questions = Array.from(this.questionBank.values());
        
        if (organizerId && this.isOrganizer(organizerId)) {
            // Organizers can see all questions
        } else {
            // Regular users see only basic info
            questions = questions.map(q => ({
                id: q.id,
                category: q.category,
                difficulty: q.difficulty,
                timesUsed: q.timesUsed,
                successRate: q.successRate
            }));
        }
        
        if (category && category !== 'all') {
            questions = questions.filter(q => q.category === category);
        }
        
        return {
            questions,
            totalCount: questions.length,
            categories: this.categories,
            isOrganizer: organizerId ? this.isOrganizer(organizerId) : false
        };
    }

    // Get minigame history
    getMinigameHistory(limit = 20) {
        return this.gameHistory
            .slice(-limit)
            .reverse()
            .map(game => ({
                id: game.id,
                gameId: game.gameId,
                startTime: game.startTime,
                endTime: game.endTime,
                questionsCount: game.questions.length,
                participantCount: game.participants.size,
                winner: game.results.winner,
                duration: game.results.duration
            }));
    }
}

module.exports = MinigameSystem;