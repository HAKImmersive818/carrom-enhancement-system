# 🏆 Carrom Enhancement System

A comprehensive digital enhancement system for Carrom board games featuring ESP32 hardware integration, real-time scoring, ELO ratings, minigames, and betting system.

![Carrom Enhancement System](https://img.shields.io/badge/Status-Production%20Ready-brightgreen)
![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![Flutter](https://img.shields.io/badge/Flutter-3.0+-blue)
![ESP32](https://img.shields.io/badge/ESP32-Arduino-orange)

## Features

### Hardware Integration
- **ESP32 Development Board** with TCS34725 color sensor
- **16x2 I2C LCD Display** for live score display
- **Automatic piece detection** and scoring
- **Real-time score tracking**

### Game Features
- **Digital Scoreboard** - Automatic score calculation
- **Mock Carrom Board** - Virtual training environment
- **ELO Rating System** - Chess-like player rankings
- **Leaderboards** - Daily, weekly, and all-time rankings
- **Kahoot Minigames** - Trivia with team bonuses
- **Betting System** - Round prediction with multipliers

### Technical Stack
- **Backend**: Node.js with Express
- **Database**: SQLite for local data storage
- **Communication**: WebSocket for real-time updates
- **Hardware**: ESP32 with Arduino IDE
- **Frontend Ready**: Structured for Flutter integration

## Hardware Setup

### Components Required
- ESP32 Development Board
- TCS34725 RGB Color Sensor
- 16x2 I2C LCD Display
- Micro USB Cable
- Power Bank
- Jumper Wires

### Wiring Diagram
```
ESP32     TCS34725     LCD (I2C)
VCC   ->  VCC      ->  VCC
GND   ->  GND      ->  GND
SDA   ->  SDA      ->  SDA (GPIO 21)
SCL   ->  SCL      ->  SCL (GPIO 22)
```

## Installation

```bash
cd carrom-app
npm install
npm start
```

## API Endpoints

- `GET /api/game/status` - Current game status
- `POST /api/game/start` - Start new game
- `GET /api/leaderboard` - Get leaderboard
- `POST /api/minigame/question` - Add trivia question
- `POST /api/betting/predict` - Place prediction bet

## Flutter Integration

This backend is designed to work seamlessly with Flutter. The API endpoints and WebSocket connections provide all necessary data for a complete mobile app experience.

## Development

```bash
npm run dev  # Development mode with hot reload
```

## Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request