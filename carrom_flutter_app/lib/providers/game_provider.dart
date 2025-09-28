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
  List<Map<String, dynamic>> _players = [];
  String _gameStatus = 'idle';

  // Hardware State
  bool _isBluetoothConnected = false;
  bool _isBluetoothConnecting = false;
  int _player1Score = 0;
  int _player2Score = 0;
  String _currentPlayer = 'P1';
  String _hardwareStatus = 'Disconnected';
  String? _lastColorDetected;
  String? _lcdDisplay;

  // WebSocket State
  bool _isWebSocketConnected = false;
  String _connectionStatus = 'Disconnected';

  // Error State
  String? _lastError;

  // Getters
  String? get currentGameId => _currentGameId;
  Map<String, dynamic>? get gameState => _gameState;
  String? get playerId => _playerId;
  String? get playerName => _playerName;
  bool get isGameActive => _isGameActive;
  List<Map<String, dynamic>> get players => _players;
  String get gameStatus => _gameStatus;
  
  bool get isBluetoothConnected => _isBluetoothConnected;
  bool get isBluetoothConnecting => _isBluetoothConnecting;
  int get player1Score => _player1Score;
  int get player2Score => _player2Score;
  String get currentPlayer => _currentPlayer;
  String get hardwareStatus => _hardwareStatus;
  String? get lastColorDetected => _lastColorDetected;
  String? get lcdDisplay => _lcdDisplay;
  
  bool get isWebSocketConnected => _isWebSocketConnected;
  String get connectionStatus => _connectionStatus;
  String? get lastError => _lastError;

  void initialize(String playerId, String playerName) {
    _playerId = playerId;
    _playerName = playerName;
    
    // Initialize WebSocket
    _initializeWebSocket();
    
    // Initialize Bluetooth
    _initializeBluetooth();

    notifyListeners();
  }

  void _initializeWebSocket() {
    _webSocketService.connect(_playerId!, _playerName!);
    _setupWebSocketListeners();
  }

  void _initializeBluetooth() {
    _setupBluetoothListeners();
  }

  void _setupWebSocketListeners() {
    _webSocketService.onGameStateUpdate = (data) {
      _gameState = data;
      _isGameActive = data['state'] == 'playing';
      _gameStatus = data['state'] ?? 'idle';
      if (data['players'] != null) {
        _players = List<Map<String, dynamic>>.from(data['players']);
      }
      notifyListeners();
    };

    _webSocketService.onPieceScored = (data) {
      // Update local scores if needed
      if (data['player1Score'] != null) {
        _player1Score = data['player1Score'];
      }
      if (data['player2Score'] != null) {
        _player2Score = data['player2Score'];
      }
      notifyListeners();
    };

    _webSocketService.onPlayerJoined = (data) {
      if (data['players'] != null) {
        _players = List<Map<String, dynamic>>.from(data['players']);
      }
      notifyListeners();
    };

    _webSocketService.onPlayerLeft = (data) {
      if (data['players'] != null) {
        _players = List<Map<String, dynamic>>.from(data['players']);
      }
      notifyListeners();
    };

    _webSocketService.onGameStarted = (data) {
      _gameState = data['gameState'];
      _isGameActive = true;
      _gameStatus = 'playing';
      notifyListeners();
    };

    _webSocketService.onGameEnded = (data) {
      _isGameActive = false;
      _gameStatus = 'ended';
      notifyListeners();
    };

    _webSocketService.onError = (error) {
      _lastError = error;
      _connectionStatus = 'Error: $error';
      notifyListeners();
    };
  }

  void _setupBluetoothListeners() {
    _bluetoothService.onScoreUpdate = (player, pieceType, score, p1Score, p2Score) {
      _player1Score = p1Score;
      _player2Score = p2Score;
      _currentPlayer = player == 'P1' ? 'P2' : 'P1'; // Switch turns
      
      // Sync with backend if game is active
      if (_currentGameId != null && _isGameActive) {
        _syncScoreWithBackend(player, pieceType, score);
      }
      
      notifyListeners();
    };

    _bluetoothService.onStatusUpdate = (status) {
      _hardwareStatus = status;
      notifyListeners();
    };

    _bluetoothService.onColorDetected = (color, r, g, b) {
      _lastColorDetected = '$color (R:$r G:$g B:$b)';
      notifyListeners();
    };

    _bluetoothService.onLcdUpdate = (display) {
      _lcdDisplay = display;
      notifyListeners();
    };

    _bluetoothService.onError = (error) {
      _lastError = error;
      _isBluetoothConnected = false;
      _isBluetoothConnecting = false;
      _hardwareStatus = 'Error: $error';
      notifyListeners();
    };
  }

  Future<void> _syncScoreWithBackend(String player, String pieceType, int score) async {
    try {
      await _apiService.scoreManual(_currentGameId!, _playerId!, pieceType, 'hardware_pocket');
    } catch (e) {
      _lastError = 'Error syncing score: $e';
      print('Error syncing score with backend: $e');
    }
  }

  // Game Management
  Future<bool> createGame() async {
    _clearError();
    try {
      final result = await _apiService.createGame(_playerId!, _playerName!);
      _currentGameId = result['gameId'];
      _gameState = result['game'];
      _gameStatus = 'waiting';
      _webSocketService.joinGameRoom(_currentGameId!);
      notifyListeners();
      return true;
    } catch (e) {
      _lastError = 'Error creating game: $e';
      notifyListeners();
      return false;
    }
  }

  Future<bool> joinGame(String gameId) async {
    _clearError();
    try {
      final result = await _apiService.joinGame(gameId, _playerId!, _playerName!);
      _currentGameId = gameId;
      _gameState = result['game'];
      _gameStatus = result['game']['state'] ?? 'waiting';
      _webSocketService.joinGameRoom(gameId);
      notifyListeners();
      return true;
    } catch (e) {
      _lastError = 'Error joining game: $e';
      notifyListeners();
      return false;
    }
  }

  Future<bool> startGame() async {
    if (_currentGameId == null) return false;
    
    _clearError();
    try {
      await _apiService.startGame(_currentGameId!, _playerId!);
      // Start hardware game if connected
      if (_isBluetoothConnected) {
        await _bluetoothService.startGame();
      }
      return true;
    } catch (e) {
      _lastError = 'Error starting game: $e';
      notifyListeners();
      return false;
    }
  }

  Future<void> leaveGame() async {
    if (_currentGameId != null) {
      _webSocketService.leaveGameRoom(_currentGameId!);
    }
    _currentGameId = null;
    _gameState = null;
    _isGameActive = false;
    _gameStatus = 'idle';
    _players.clear();
    _resetScores();
    notifyListeners();
  }

  Future<void> refreshGameStatus() async {
    if (_currentGameId != null) {
      try {
        final status = await _apiService.getGameStatus(_currentGameId!);
        _gameState = status;
        _isGameActive = status['state'] == 'playing';
        _gameStatus = status['state'] ?? 'idle';
        notifyListeners();
      } catch (e) {
        _lastError = 'Error refreshing game: $e';
        notifyListeners();
      }
    }
  }

  // Hardware Management
  Future<bool> connectBluetooth() async {
    _clearError();
    _isBluetoothConnecting = true;
    notifyListeners();
    
    try {
      final success = await _bluetoothService.connectToCarromBoard();
      _isBluetoothConnected = success;
      _isBluetoothConnecting = false;
      
      if (success) {
        _hardwareStatus = 'Connected to CarromBoard';
        await _bluetoothService.requestStatus();
      } else {
        _hardwareStatus = 'Failed to connect';
      }
      
      notifyListeners();
      return success;
    } catch (e) {
      _lastError = 'Bluetooth connection error: $e';
      _isBluetoothConnected = false;
      _isBluetoothConnecting = false;
      _hardwareStatus = 'Connection failed';
      notifyListeners();
      return false;
    }
  }

  void disconnectBluetooth() {
    _bluetoothService.disconnect();
    _isBluetoothConnected = false;
    _isBluetoothConnecting = false;
    _hardwareStatus = 'Disconnected';
    _resetScores();
    notifyListeners();
  }

  Future<void> resetHardwareGame() async {
    if (_isBluetoothConnected) {
      await _bluetoothService.resetGame();
    }
    _resetScores();
    notifyListeners();
  }

  Future<void> calibrateHardware() async {
    if (_isBluetoothConnected) {
      await _bluetoothService.calibrateSensor();
    }
  }

  void _resetScores() {
    _player1Score = 0;
    _player2Score = 0;
    _currentPlayer = 'P1';
  }

  // Utility Methods
  void _clearError() {
    _lastError = null;
  }

  String getPlayerName(String playerId) {
    final player = _players.firstWhere(
      (p) => p['id'] == playerId,
      orElse: () => {'name': 'Unknown Player'},
    );
    return player['name'] ?? 'Unknown Player';
  }

  bool isCurrentPlayer(String playerId) {
    if (_gameState == null) return false;
    return _gameState!['currentPlayer'] == playerId;
  }

  int getTotalScore() {
    return _player1Score + _player2Score;
  }

  String getScoreDisplay() {
    return 'P1: $_player1Score | P2: $_player2Score';
  }

  @override
  void dispose() {
    _apiService.dispose();
    _webSocketService.disconnect();
    _bluetoothService.disconnect();
    super.dispose();
  }
}