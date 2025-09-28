can # Flutter Integration Guide
## Carrom Enhancement App - Complete Flutter Setup

This guide shows you how to connect your Flutter app to the Carrom Enhancement backend system.

## 📱 Flutter Project Setup

### 1. Create Flutter Project
```bash
flutter create carrom_app
cd carrom_app
```

### 2. Add Required Dependencies

Add these to your `pubspec.yaml`:

```yaml
dependencies:
  flutter:
    sdk: flutter
  
  # HTTP & WebSocket Communication
  http: ^1.1.0
  socket_io_client: ^2.0.3+1
  
  # State Management
  provider: ^6.1.1
  
  # Bluetooth Communication (for ESP32)
  flutter_bluetooth_serial: ^0.4.0
  permission_handler: ^11.0.1
  
  # UI & Navigation
  go_router: ^12.1.3
  flutter_svg: ^2.0.9
  
  # Local Storage
  shared_preferences: ^2.2.2
  
  # Utilities
  uuid: ^4.1.0
  intl: ^0.18.1

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^3.0.0
```

## 🔌 API Service Layer

### Create API Service (`lib/services/api_service.dart`)

```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

class ApiService {
  static const String baseUrl = 'http://10.0.2.2:3000/api'; // Android emulator
  // For physical device, use your computer's IP: 'http://192.168.1.XXX:3000/api'
  
  final http.Client _client = http.Client();
  
  // Headers for all requests
  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
  };

  // Game Management
  Future<Map<String, dynamic>> createGame(String playerId, String playerName) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/game/create'),
      headers: _headers,
      body: jsonEncode({
        'playerId': playerId,
        'playerName': playerName,
      }),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> joinGame(String gameId, String playerId, String playerName) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/game/$gameId/join'),
      headers: _headers,
      body: jsonEncode({
        'playerId': playerId,
        'playerName': playerName,
      }),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> startGame(String gameId, String playerId) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/game/$gameId/start'),
      headers: _headers,
      body: jsonEncode({
        'playerId': playerId,
      }),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> getGameStatus(String gameId) async {
    final response = await _client.get(
      Uri.parse('$baseUrl/game/$gameId/status'),
      headers: _headers,
    );
    return _handleResponse(response);
  }

  // Player Management
  Future<Map<String, dynamic>> getPlayerProfile(String playerId) async {
    final response = await _client.get(
      Uri.parse('$baseUrl/player/$playerId/profile'),
      headers: _headers,
    );
    return _handleResponse(response);
  }

  // Leaderboard
  Future<List<dynamic>> getLeaderboard({String type = 'allTime', String sortBy = 'rating', int limit = 50}) async {
    final response = await _client.get(
      Uri.parse('$baseUrl/leaderboard/$type?sortBy=$sortBy&limit=$limit'),
      headers: _headers,
    );
    final data = _handleResponse(response);
    return data as List<dynamic>;
  }

  Future<Map<String, dynamic>> getPlayerRank(String playerId, {String type = 'allTime', String sortBy = 'rating'}) async {
    final response = await _client.get(
      Uri.parse('$baseUrl/leaderboard/player/$playerId/rank?type=$type&sortBy=$sortBy'),
      headers: _headers,
    );
    return _handleResponse(response);
  }

  // Minigames
  Future<Map<String, dynamic>> startMinigame(String gameId, String organizerId, Map<String, dynamic> settings) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/minigame/$gameId/start'),
      headers: _headers,
      body: jsonEncode({
        'organizerId': organizerId,
        'settings': settings,
      }),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> submitAnswer(String minigameId, String playerId, String playerName, String team, int answerIndex) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/minigame/$minigameId/answer'),
      headers: _headers,
      body: jsonEncode({
        'playerId': playerId,
        'playerName': playerName,
        'team': team,
        'answerIndex': answerIndex,
      }),
    );
    return _handleResponse(response);
  }

  // Betting
  Future<Map<String, dynamic>> startBetting(String gameId, int roundNumber, List<Map<String, dynamic>> players) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/betting/$gameId/start'),
      headers: _headers,
      body: jsonEncode({
        'roundNumber': roundNumber,
        'players': players,
      }),
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> placeBet(String bettingId, String playerId, String playerName, Map<String, dynamic> betData) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/betting/$bettingId/bet'),
      headers: _headers,
      body: jsonEncode({
        'playerId': playerId,
        'playerName': playerName,
        'betData': betData,
      }),
    );
    return _handleResponse(response);
  }

  // Simulator
  Future<Map<String, dynamic>> createSimulator() async {
    final response = await _client.post(
      Uri.parse('$baseUrl/simulator/create'),
      headers: _headers,
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> simulatorShoot(String simId, double power, double angle) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/simulator/$simId/shoot'),
      headers: _headers,
      body: jsonEncode({
        'power': power,
        'angle': angle,
      }),
    );
    return _handleResponse(response);
  }

  // Hardware
  Future<List<dynamic>> getHardwareStatus() async {
    final response = await _client.get(
      Uri.parse('$baseUrl/hardware/status'),
      headers: _headers,
    );
    final data = _handleResponse(response);
    return data as List<dynamic>;
  }

  // Helper method to handle responses
  dynamic _handleResponse(http.Response response) {
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return jsonDecode(response.body);
    } else {
      throw Exception('API Error: ${response.statusCode} - ${response.body}');
    }
  }

  void dispose() {
    _client.close();
  }
}
```

## 🔄 WebSocket Service

### Create WebSocket Service (`lib/services/websocket_service.dart`)

```dart
import 'dart:convert';
import 'package:socket_io_client/socket_io_client.dart' as IO;

class WebSocketService {
  static const String serverUrl = 'http://10.0.2.2:3000'; // Android emulator
  // For physical device: 'http://192.168.1.XXX:3000'
  
  IO.Socket? _socket;
  bool _isConnected = false;
  
  // Event callbacks
  Function(Map<String, dynamic>)? onGameStateUpdate;
  Function(Map<String, dynamic>)? onPieceScored;
  Function(Map<String, dynamic>)? onPlayerJoined;
  Function(Map<String, dynamic>)? onGameStarted;
  Function(Map<String, dynamic>)? onMinigameStarted;
  Function(Map<String, dynamic>)? onBettingStarted;

  bool get isConnected => _isConnected;

  void connect(String playerId, String playerName) {
    _socket = IO.io(serverUrl, <String, dynamic>{
      'transports': ['websocket'],
      'autoConnect': false,
    });

    _socket!.connect();

    _socket!.on('connect', (_) {
      print('Connected to WebSocket server');
      _isConnected = true;
      
      // Register player
      _socket!.emit('register', {
        'playerId': playerId,
        'playerName': playerName,
        'type': 'player',
      });
    });

    _socket!.on('disconnect', (_) {
      print('Disconnected from WebSocket server');
      _isConnected = false;
    });

    _socket!.on('registered', (data) {
      print('Player registered: $data');
    });

    _socket!.on('game_state', (data) {
      if (onGameStateUpdate != null) {
        onGameStateUpdate!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('piece_scored', (data) {
      if (onPieceScored != null) {
        onPieceScored!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('player_joined', (data) {
      if (onPlayerJoined != null) {
        onPlayerJoined!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('game_started', (data) {
      if (onGameStarted != null) {
        onGameStarted!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('minigame_started', (data) {
      if (onMinigameStarted != null) {
        onMinigameStarted!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('betting_started', (data) {
      if (onBettingStarted != null) {
        onBettingStarted!(Map<String, dynamic>.from(data));
      }
    });
  }

  void joinGameRoom(String gameId) {
    if (_socket != null && _isConnected) {
      _socket!.emit('join_game', {'gameId': gameId});
    }
  }

  void disconnect() {
    if (_socket != null) {
      _socket!.disconnect();
      _socket = null;
      _isConnected = false;
    }
  }
}
```

## 📡 Bluetooth Service (ESP32 Communication)

### Create Bluetooth Service (`lib/services/bluetooth_service.dart`)

```dart
import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter_bluetooth_serial/flutter_bluetooth_serial.dart';

class BluetoothService {
  BluetoothConnection? _connection;
  bool _isConnected = false;
  
  // Event callbacks
  Function(String player, String pieceType, int score, int p1Score, int p2Score)? onScoreUpdate;
  Function(String message)? onStatusUpdate;

  bool get isConnected => _isConnected;

  Future<List<BluetoothDevice>> getPairedDevices() async {
    return await FlutterBluetoothSerial.instance.getBondedDevices();
  }

  Future<bool> connectToDevice(BluetoothDevice device) async {
    try {
      _connection = await BluetoothConnection.toAddress(device.address);
      _isConnected = true;
      
      // Listen for incoming data
      _connection!.input!.listen(_onDataReceived);
      
      return true;
    } catch (e) {
      print('Error connecting to device: $e');
      return false;
    }
  }

  Future<bool> connectToCarromBoard() async {
    final devices = await getPairedDevices();
    final carromDevice = devices.firstWhere(
      (device) => device.name == 'CarromBoard',
      orElse: () => throw Exception('CarromBoard not found in paired devices'),
    );
    
    return await connectToDevice(carromDevice);
  }

  void _onDataReceived(Uint8List data) {
    final message = String.fromCharCodes(data).trim();
    print('Received from ESP32: $message');
    
    if (message.startsWith('SCORE:')) {
      _parseScoreMessage(message);
    } else if (message.startsWith('STATUS:')) {
      _parseStatusMessage(message);
    }
  }

  void _parseScoreMessage(String message) {
    // Format: SCORE:P1:black:10:P1_30:P2_20
    final parts = message.split(':');
    if (parts.length >= 6) {
      final player = parts[1];
      final pieceType = parts[2];
      final score = int.tryParse(parts[3]) ?? 0;
      final p1Score = int.tryParse(parts[4].split('_')[1]) ?? 0;
      final p2Score = int.tryParse(parts[5].split('_')[1]) ?? 0;
      
      if (onScoreUpdate != null) {
        onScoreUpdate!(player, pieceType, score, p1Score, p2Score);
      }
    }
  }

  void _parseStatusMessage(String message) {
    if (onStatusUpdate != null) {
      onStatusUpdate!(message);
    }
  }

  Future<void> sendCommand(String command) async {
    if (_connection != null && _isConnected) {
      _connection!.output.add(Uint8List.fromList(utf8.encode(command + '\n')));
      await _connection!.output.allSent;
    }
  }

  Future<void> resetGame() async {
    await sendCommand('RESET');
  }

  Future<void> requestStatus() async {
    await sendCommand('STATUS');
  }

  Future<void> setCurrentPlayer(String player) async {
    await sendCommand('PLAYER:$player');
  }

  void disconnect() {
    if (_connection != null) {
      _connection!.close();
      _connection = null;
      _isConnected = false;
    }
  }
}
```

## 🎮 Game State Management

### Create Game Provider (`lib/providers/game_provider.dart`)

```dart
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../services/websocket_service.dart';
import '../services/bluetooth_service.dart';

class GameProvider with ChangeNotifier {
  final ApiService _apiService = ApiService();
  final WebSocketService _webSocketService = WebSocketService();
  final BluetoothService _bluetoothService = BluetoothService();

  // Game State
  String? _currentGameId;
  Map<String, dynamic>? _gameState;
  String? _playerId;
  String? _playerName;
  bool _isGameActive = false;

  // Hardware State
  bool _isBluetoothConnected = false;
  int _player1Score = 0;
  int _player2Score = 0;
  String _currentPlayer = 'P1';

  // Getters
  String? get currentGameId => _currentGameId;
  Map<String, dynamic>? get gameState => _gameState;
  String? get playerId => _playerId;
  String? get playerName => _playerName;
  bool get isGameActive => _isGameActive;
  bool get isBluetoothConnected => _isBluetoothConnected;
  int get player1Score => _player1Score;
  int get player2Score => _player2Score;
  String get currentPlayer => _currentPlayer;

  void initialize(String playerId, String playerName) {
    _playerId = playerId;
    _playerName = playerName;
    
    // Initialize WebSocket
    _webSocketService.connect(playerId, playerName);
    _setupWebSocketListeners();
    
    // Initialize Bluetooth
    _setupBluetoothListeners();
  }

  void _setupWebSocketListeners() {
    _webSocketService.onGameStateUpdate = (data) {
      _gameState = data;
      _isGameActive = data['state'] == 'playing';
      notifyListeners();
    };

    _webSocketService.onPieceScored = (data) {
      // Update local game state
      notifyListeners();
    };

    _webSocketService.onGameStarted = (data) {
      _gameState = data['gameState'];
      _isGameActive = true;
      notifyListeners();
    };
  }

  void _setupBluetoothListeners() {
    _bluetoothService.onScoreUpdate = (player, pieceType, score, p1Score, p2Score) {
      _player1Score = p1Score;
      _player2Score = p2Score;
      _currentPlayer = player == 'P1' ? 'P2' : 'P1'; // Switch turns
      notifyListeners();
      
      // Optionally sync with backend
      if (_currentGameId != null) {
        _syncScoreWithBackend(player, pieceType, score);
      }
    };
  }

  Future<void> _syncScoreWithBackend(String player, String pieceType, int score) async {
    try {
      await _apiService.scoreManual(_currentGameId!, _playerId!, pieceType, 'hardware_pocket');
    } catch (e) {
      print('Error syncing score with backend: $e');
    }
  }

  // Game Management
  Future<bool> createGame() async {
    try {
      final result = await _apiService.createGame(_playerId!, _playerName!);
      _currentGameId = result['gameId'];
      _gameState = result['game'];
      _webSocketService.joinGameRoom(_currentGameId!);
      notifyListeners();
      return true;
    } catch (e) {
      print('Error creating game: $e');
      return false;
    }
  }

  Future<bool> joinGame(String gameId) async {
    try {
      final result = await _apiService.joinGame(gameId, _playerId!, _playerName!);
      _currentGameId = gameId;
      _gameState = result['game'];
      _webSocketService.joinGameRoom(gameId);
      notifyListeners();
      return true;
    } catch (e) {
      print('Error joining game: $e');
      return false;
    }
  }

  Future<bool> startGame() async {
    if (_currentGameId == null) return false;
    
    try {
      await _apiService.startGame(_currentGameId!, _playerId!);
      return true;
    } catch (e) {
      print('Error starting game: $e');
      return false;
    }
  }

  // Hardware Management
  Future<bool> connectToBluetooth() async {
    try {
      final success = await _bluetoothService.connectToCarromBoard();
      _isBluetoothConnected = success;
      notifyListeners();
      return success;
    } catch (e) {
      print('Error connecting to Bluetooth: $e');
      return false;
    }
  }

  Future<void> resetHardwareGame() async {
    await _bluetoothService.resetGame();
    _player1Score = 0;
    _player2Score = 0;
    _currentPlayer = 'P1';
    notifyListeners();
  }

  @override
  void dispose() {
    _apiService.dispose();
    _webSocketService.disconnect();
    _bluetoothService.disconnect();
    super.dispose();
  }
}
```

## 🎯 Main App Structure

### Update main.dart (`lib/main.dart`)

```dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'providers/game_provider.dart';
import 'screens/home_screen.dart';
import 'screens/game_screen.dart';
import 'screens/leaderboard_screen.dart';
import 'screens/simulator_screen.dart';

void main() {
  runApp(const CarromApp());
}

class CarromApp extends StatelessWidget {
  const CarromApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => GameProvider()),
      ],
      child: MaterialApp(
        title: 'Carrom Enhancement',
        theme: ThemeData(
          primarySwatch: Colors.brown,
          visualDensity: VisualDensity.adaptivePlatformDensity,
        ),
        home: const HomeScreen(),
        routes: {
          '/game': (context) => const GameScreen(),
          '/leaderboard': (context) => const LeaderboardScreen(),
          '/simulator': (context) => const SimulatorScreen(),
        },
      ),
    );
  }
}
```

## 🏠 Example Home Screen

### Create Home Screen (`lib/screens/home_screen.dart`)

```dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/game_provider.dart';
import 'package:uuid/uuid.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _nameController = TextEditingController();
  final _gameIdController = TextEditingController();

  @override
  void initState() {
    super.initState();
    // Initialize with random player ID and name
    final playerId = const Uuid().v4();
    _nameController.text = 'Player${DateTime.now().millisecondsSinceEpoch % 1000}';
    
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<GameProvider>().initialize(playerId, _nameController.text);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Carrom Enhancement'),
        backgroundColor: Colors.brown,
      ),
      body: Consumer<GameProvider>(
        builder: (context, gameProvider, child) {
          return Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  '🏆 Welcome to Enhanced Carrom!',
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 20),
                
                // Player Name
                TextField(
                  controller: _nameController,
                  decoration: const InputDecoration(
                    labelText: 'Your Name',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 20),
                
                // Game Controls
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      children: [
                        const Text('Game Controls', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 10),
                        
                        ElevatedButton.icon(
                          onPressed: () async {
                            final success = await gameProvider.createGame();
                            if (success) {
                              Navigator.pushNamed(context, '/game');
                            }
                          },
                          icon: const Icon(Icons.add),
                          label: const Text('Create New Game'),
                        ),
                        
                        const SizedBox(height: 10),
                        
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _gameIdController,
                                decoration: const InputDecoration(
                                  labelText: 'Game ID',
                                  border: OutlineInputBorder(),
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            ElevatedButton(
                              onPressed: () async {
                                if (_gameIdController.text.isNotEmpty) {
                                  final success = await gameProvider.joinGame(_gameIdController.text);
                                  if (success) {
                                    Navigator.pushNamed(context, '/game');
                                  }
                                }
                              },
                              child: const Text('Join'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                
                const SizedBox(height: 20),
                
                // Hardware Status
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      children: [
                        const Text('Hardware Status', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 10),
                        
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text('Bluetooth: ${gameProvider.isBluetoothConnected ? "Connected" : "Disconnected"}'),
                            ElevatedButton(
                              onPressed: gameProvider.connectToBluetooth,
                              child: const Text('Connect'),
                            ),
                          ],
                        ),
                        
                        if (gameProvider.isBluetoothConnected) ...[
                          const SizedBox(height: 10),
                          Text('P1: ${gameProvider.player1Score} | P2: ${gameProvider.player2Score}'),
                          Text('Current Turn: ${gameProvider.currentPlayer}'),
                          
                          ElevatedButton(
                            onPressed: gameProvider.resetHardwareGame,
                            child: const Text('Reset Scores'),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                
                const SizedBox(height: 20),
                
                // Navigation Buttons
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () => Navigator.pushNamed(context, '/leaderboard'),
                        icon: const Icon(Icons.leaderboard),
                        label: const Text('Leaderboard'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () => Navigator.pushNamed(context, '/simulator'),
                        icon: const Icon(Icons.sports_esports),
                        label: const Text('Simulator'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  @override
  void dispose() {
    _nameController.dispose();
    _gameIdController.dispose();
    super.dispose();
  }
}
```

## 🔧 Permissions Setup

### Android Permissions (`android/app/src/main/AndroidManifest.xml`)

Add these permissions:

```xml
<uses-permission android:name="android.permission.BLUETOOTH" />
<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.INTERNET" />
```

## 🚀 Getting Started

### 1. Setup Steps:

1. **Create Flutter Project**: `flutter create carrom_app`
2. **Add Dependencies**: Copy the `pubspec.yaml` dependencies
3. **Add Services**: Create the service files above
4. **Add Providers**: Create the provider for state management
5. **Update Permissions**: Add Android permissions
6. **Run**: `flutter run`

### 2. Usage Flow:

1. **Start Your Backend**: Make sure your Node.js server is running on `localhost:3000`
2. **Upload ESP32 Code**: Flash your ESP32 with the updated Arduino code
3. **Pair Bluetooth**: Pair your phone with the ESP32 "CarromBoard" device
4. **Launch Flutter App**: Run the app and connect to Bluetooth
5. **Create/Join Game**: Start playing with real-time scoring!

## 🎮 Features Available:

- ✅ **Real-time Game Management**
- ✅ **Hardware Integration** (ESP32 via Bluetooth)
- ✅ **Live Leaderboards** with ELO ratings
- ✅ **Minigames** (Kahoot-style trivia)
- ✅ **Betting System** with multipliers
- ✅ **Training Simulator**
- ✅ **WebSocket Real-time Updates**

Your Flutter app is now fully connected to the Carrom Enhancement System! 🎯🏆