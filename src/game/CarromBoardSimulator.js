/**
 * Mock Carrom Board Simulator
 * Virtual training environment with physics simulation
 */

class CarromBoardSimulator {
    constructor(canvasWidth = 800, canvasHeight = 800) {
        this.width = canvasWidth;
        this.height = canvasHeight;
        this.boardSize = Math.min(canvasWidth, canvasHeight) * 0.9;
        this.center = { x: canvasWidth / 2, y: canvasHeight / 2 };
        
        // Board elements
        this.board = this.createBoard();
        this.pieces = [];
        this.pockets = this.createPockets();
        this.striker = null;
        
        // Game state
        this.isSimulating = false;
        this.currentPlayer = null;
        this.gameMode = 'practice'; // practice, training, challenge
        
        // Physics settings
        this.friction = 0.98;
        this.bounceDamping = 0.8;
        this.minVelocity = 0.1;
        
        // Training metrics
        this.trainingStats = {
            attempts: 0,
            successful: 0,
            accuracy: 0,
            avgPower: 0,
            bestShot: null
        };
        
        this.initializePieces();
    }

    createBoard() {
        const boardRadius = this.boardSize / 2;
        return {
            center: this.center,
            radius: boardRadius,
            corners: this.calculateCorners(boardRadius),
            lines: this.calculateLines(boardRadius)
        };
    }

    calculateCorners(radius) {
        const offset = radius * 0.9;
        return [
            { x: this.center.x - offset, y: this.center.y - offset }, // Top-left
            { x: this.center.x + offset, y: this.center.y - offset }, // Top-right
            { x: this.center.x + offset, y: this.center.y + offset }, // Bottom-right
            { x: this.center.x - offset, y: this.center.y + offset }  // Bottom-left
        ];
    }

    calculateLines(radius) {
        const lineOffset = radius * 0.7;
        return {
            horizontal: [
                { x1: this.center.x - lineOffset, y1: this.center.y, x2: this.center.x + lineOffset, y2: this.center.y }
            ],
            vertical: [
                { x1: this.center.x, y1: this.center.y - lineOffset, x2: this.center.x, y2: this.center.y + lineOffset }
            ],
            diagonal: [
                { x1: this.center.x - lineOffset, y1: this.center.y - lineOffset, x2: this.center.x + lineOffset, y2: this.center.y + lineOffset },
                { x1: this.center.x + lineOffset, y1: this.center.y - lineOffset, x2: this.center.x - lineOffset, y2: this.center.y + lineOffset }
            ]
        };
    }

    createPockets() {
        const pocketRadius = 25;
        const corners = this.board.corners;
        
        return [
            { id: 'NW', x: corners[0].x, y: corners[0].y, radius: pocketRadius, scored: [] },
            { id: 'NE', x: corners[1].x, y: corners[1].y, radius: pocketRadius, scored: [] },
            { id: 'SE', x: corners[2].x, y: corners[2].y, radius: pocketRadius, scored: [] },
            { id: 'SW', x: corners[3].x, y: corners[3].y, radius: pocketRadius, scored: [] }
        ];
    }

    initializePieces() {
        this.pieces = [];
        
        // Create center formation
        const centerFormation = this.createCenterFormation();
        
        // White pieces (9)
        for (let i = 0; i < 9; i++) {
            this.pieces.push({
                id: `white_${i}`,
                type: 'white',
                color: '#FFFFFF',
                x: centerFormation[i].x,
                y: centerFormation[i].y,
                radius: 12,
                vx: 0,
                vy: 0,
                mass: 1,
                value: 20,
                active: true
            });
        }
        
        // Black pieces (9)
        for (let i = 0; i < 9; i++) {
            this.pieces.push({
                id: `black_${i}`,
                type: 'black',
                color: '#000000',
                x: centerFormation[i + 9].x,
                y: centerFormation[i + 9].y,
                radius: 12,
                vx: 0,
                vy: 0,
                mass: 1,
                value: 10,
                active: true
            });
        }
        
        // Red piece (Queen) - center
        this.pieces.push({
            id: 'red_queen',
            type: 'red',
            color: '#FF0000',
            x: this.center.x,
            y: this.center.y,
            radius: 12,
            vx: 0,
            vy: 0,
            mass: 1,
            value: 50,
            active: true
        });
        
        // Create striker
        this.striker = {
            id: 'striker',
            type: 'striker',
            color: '#8B4513',
            x: this.center.x,
            y: this.center.y + this.boardSize * 0.35,
            radius: 15,
            vx: 0,
            vy: 0,
            mass: 2,
            active: true,
            canMove: true
        };
    }

    createCenterFormation() {
        const positions = [];
        const radius = 60;
        const rings = 3;
        
        // Center position for queen is handled separately
        // Create concentric rings
        for (let ring = 1; ring <= rings; ring++) {
            const piecesInRing = ring === 1 ? 6 : (ring === 2 ? 12 : 6);
            const ringRadius = radius * ring / rings;
            
            for (let i = 0; i < piecesInRing; i++) {
                const angle = (2 * Math.PI * i) / piecesInRing;
                positions.push({
                    x: this.center.x + ringRadius * Math.cos(angle),
                    y: this.center.y + ringRadius * Math.sin(angle)
                });
            }
        }
        
        return positions.slice(0, 18); // Return first 18 positions for white and black pieces
    }

    // Simulate striker shot
    shootStriker(power, angle) {
        if (this.isSimulating) return false;
        
        const maxPower = 20;
        const actualPower = Math.min(power, maxPower);
        
        this.striker.vx = actualPower * Math.cos(angle);
        this.striker.vy = actualPower * Math.sin(angle);
        
        this.isSimulating = true;
        this.trainingStats.attempts++;
        
        // Record shot for training analysis
        this.recordShot(power, angle);
        
        return true;
    }

    // Physics simulation step
    simulateStep() {
        if (!this.isSimulating) return;
        
        let hasMovement = false;
        
        // Update striker
        if (this.striker.active) {
            this.updatePiece(this.striker);
            if (this.isMoving(this.striker)) hasMovement = true;
        }
        
        // Update all pieces
        this.pieces.forEach(piece => {
            if (piece.active) {
                this.updatePiece(piece);
                if (this.isMoving(piece)) hasMovement = true;
            }
        });
        
        // Check collisions
        this.checkCollisions();
        
        // Check pocket scoring
        this.checkPocketScoring();
        
        // Stop simulation if no movement
        if (!hasMovement) {
            this.isSimulating = false;
            this.onTurnComplete();
        }
    }

    updatePiece(piece) {
        // Apply friction
        piece.vx *= this.friction;
        piece.vy *= this.friction;
        
        // Stop very slow pieces
        if (Math.abs(piece.vx) < this.minVelocity && Math.abs(piece.vy) < this.minVelocity) {
            piece.vx = 0;
            piece.vy = 0;
        }
        
        // Update position
        piece.x += piece.vx;
        piece.y += piece.vy;
        
        // Board boundary collision
        this.checkBoardBoundary(piece);
    }

    checkBoardBoundary(piece) {
        const boardRadius = this.board.radius;
        const dx = piece.x - this.center.x;
        const dy = piece.y - this.center.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance + piece.radius > boardRadius) {
            // Bounce off boundary
            const angle = Math.atan2(dy, dx);
            const overlap = (distance + piece.radius) - boardRadius;
            
            // Move piece back inside
            piece.x -= overlap * Math.cos(angle);
            piece.y -= overlap * Math.sin(angle);
            
            // Reflect velocity
            const normalX = Math.cos(angle);
            const normalY = Math.sin(angle);
            const dotProduct = piece.vx * normalX + piece.vy * normalY;
            
            piece.vx -= 2 * dotProduct * normalX * this.bounceDamping;
            piece.vy -= 2 * dotProduct * normalY * this.bounceDamping;
        }
    }

    checkCollisions() {
        const allPieces = [...this.pieces.filter(p => p.active), this.striker].filter(p => p.active);
        
        for (let i = 0; i < allPieces.length; i++) {
            for (let j = i + 1; j < allPieces.length; j++) {
                this.checkPieceCollision(allPieces[i], allPieces[j]);
            }
        }
    }

    checkPieceCollision(piece1, piece2) {
        const dx = piece2.x - piece1.x;
        const dy = piece2.y - piece1.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const minDistance = piece1.radius + piece2.radius;
        
        if (distance < minDistance) {
            // Collision detected
            const angle = Math.atan2(dy, dx);
            const sin = Math.sin(angle);
            const cos = Math.cos(angle);
            
            // Rotate velocities
            const v1x = piece1.vx * cos + piece1.vy * sin;
            const v1y = piece1.vy * cos - piece1.vx * sin;
            const v2x = piece2.vx * cos + piece2.vy * sin;
            const v2y = piece2.vy * cos - piece2.vx * sin;
            
            // Calculate new velocities (elastic collision)
            const m1 = piece1.mass;
            const m2 = piece2.mass;
            const newV1x = ((m1 - m2) * v1x + 2 * m2 * v2x) / (m1 + m2);
            const newV2x = ((m2 - m1) * v2x + 2 * m1 * v1x) / (m1 + m2);
            
            // Rotate back
            piece1.vx = newV1x * cos - v1y * sin;
            piece1.vy = v1y * cos + newV1x * sin;
            piece2.vx = newV2x * cos - v2y * sin;
            piece2.vy = v2y * cos + newV2x * sin;
            
            // Separate pieces
            const overlap = minDistance - distance;
            const separationX = (overlap / 2) * cos;
            const separationY = (overlap / 2) * sin;
            
            piece1.x -= separationX;
            piece1.y -= separationY;
            piece2.x += separationX;
            piece2.y += separationY;
        }
    }

    checkPocketScoring() {
        const allPieces = [...this.pieces.filter(p => p.active), this.striker].filter(p => p.active);
        
        allPieces.forEach(piece => {
            this.pockets.forEach(pocket => {
                const dx = piece.x - pocket.x;
                const dy = piece.y - pocket.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < pocket.radius - piece.radius / 2) {
                    // Piece scored in pocket
                    this.scorePiece(piece, pocket);
                }
            });
        });
    }

    scorePiece(piece, pocket) {
        piece.active = false;
        pocket.scored.push({
            piece: piece,
            timestamp: Date.now()
        });
        
        // Update training stats
        if (piece.type !== 'striker') {
            this.trainingStats.successful++;
        }
        
        // Emit scoring event
        this.onPieceScored(piece, pocket);
    }

    isMoving(piece) {
        return Math.abs(piece.vx) > this.minVelocity || Math.abs(piece.vy) > this.minVelocity;
    }

    recordShot(power, angle) {
        const shot = {
            power,
            angle,
            timestamp: Date.now(),
            striker: { x: this.striker.x, y: this.striker.y }
        };
        
        this.trainingStats.avgPower = 
            (this.trainingStats.avgPower * (this.trainingStats.attempts - 1) + power) / 
            this.trainingStats.attempts;
        
        // Store best shot
        if (!this.trainingStats.bestShot || power > this.trainingStats.bestShot.power) {
            this.trainingStats.bestShot = shot;
        }
    }

    resetBoard() {
        this.initializePieces();
        this.isSimulating = false;
        this.pockets.forEach(pocket => pocket.scored = []);
    }

    getTrainingAnalysis() {
        const accuracy = this.trainingStats.attempts > 0 ? 
            (this.trainingStats.successful / this.trainingStats.attempts) * 100 : 0;
        
        return {
            attempts: this.trainingStats.attempts,
            successful: this.trainingStats.successful,
            accuracy: Math.round(accuracy * 100) / 100,
            avgPower: Math.round(this.trainingStats.avgPower * 100) / 100,
            bestShot: this.trainingStats.bestShot,
            recommendations: this.generateRecommendations(accuracy)
        };
    }

    generateRecommendations(accuracy) {
        const recommendations = [];
        
        if (accuracy < 30) {
            recommendations.push("Focus on aiming - try shorter, more controlled shots");
            recommendations.push("Practice hitting pieces at different angles");
        } else if (accuracy < 60) {
            recommendations.push("Good progress! Try varying your shot power");
            recommendations.push("Work on combination shots");
        } else {
            recommendations.push("Excellent accuracy! Try advanced techniques");
            recommendations.push("Practice setting up multiple piece combinations");
        }
        
        if (this.trainingStats.avgPower < 10) {
            recommendations.push("Try using more power for better piece movement");
        } else if (this.trainingStats.avgPower > 18) {
            recommendations.push("Consider using less power for better control");
        }
        
        return recommendations;
    }

    // Event handlers (to be overridden)
    onPieceScored(piece, pocket) {
        console.log(`Piece ${piece.type} scored in pocket ${pocket.id}`);
    }

    onTurnComplete() {
        console.log('Turn completed');
        this.trainingStats.accuracy = this.trainingStats.attempts > 0 ? 
            (this.trainingStats.successful / this.trainingStats.attempts) * 100 : 0;
    }

    // Get current board state for rendering
    getBoardState() {
        return {
            board: this.board,
            pieces: this.pieces.filter(p => p.active),
            striker: this.striker,
            pockets: this.pockets,
            isSimulating: this.isSimulating,
            trainingStats: this.getTrainingAnalysis()
        };
    }

    // Set game mode
    setGameMode(mode) {
        this.gameMode = mode;
        if (mode === 'challenge') {
            // Add special challenge conditions
            this.setupChallenge();
        }
    }

    setupChallenge() {
        // Create specific challenging scenarios
        // Could be modified based on difficulty level
    }
}

module.exports = CarromBoardSimulator;