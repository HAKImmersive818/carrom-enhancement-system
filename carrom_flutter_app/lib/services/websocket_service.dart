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
  Function(Map<String, dynamic>)? onPlayerLeft;
  Function(Map<String, dynamic>)? onGameStarted;
  Function(Map<String, dynamic>)? onGameEnded;
  Function(Map<String, dynamic>)? onMinigameStarted;
  Function(Map<String, dynamic>)? onMinigameQuestion;
  Function(Map<String, dynamic>)? onMinigameEnded;
  Function(Map<String, dynamic>)? onBettingStarted;
  Function(Map<String, dynamic>)? onBettingEnded;
  Function(Map<String, dynamic>)? onHardwareUpdate;
  Function(String)? onError;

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

    _socket!.on('connect_error', (error) {
      print('WebSocket connection error: $error');
      if (onError != null) {
        onError!('Connection error: $error');
      }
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

    _socket!.on('player_left', (data) {
      if (onPlayerLeft != null) {
        onPlayerLeft!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('game_started', (data) {
      if (onGameStarted != null) {
        onGameStarted!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('game_ended', (data) {
      if (onGameEnded != null) {
        onGameEnded!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('minigame_started', (data) {
      if (onMinigameStarted != null) {
        onMinigameStarted!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('minigame_question', (data) {
      if (onMinigameQuestion != null) {
        onMinigameQuestion!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('minigame_ended', (data) {
      if (onMinigameEnded != null) {
        onMinigameEnded!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('betting_started', (data) {
      if (onBettingStarted != null) {
        onBettingStarted!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('betting_ended', (data) {
      if (onBettingEnded != null) {
        onBettingEnded!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('hardware_update', (data) {
      if (onHardwareUpdate != null) {
        onHardwareUpdate!(Map<String, dynamic>.from(data));
      }
    });

    _socket!.on('error', (error) {
      print('WebSocket error: $error');
      if (onError != null) {
        onError!('WebSocket error: $error');
      }
    });
  }

  void joinGameRoom(String gameId) {
    if (_socket != null && _isConnected) {
      _socket!.emit('join_game', {'gameId': gameId});
    }
  }

  void leaveGameRoom(String gameId) {
    if (_socket != null && _isConnected) {
      _socket!.emit('leave_game', {'gameId': gameId});
    }
  }

  void sendMessage(String event, Map<String, dynamic> data) {
    if (_socket != null && _isConnected) {
      _socket!.emit(event, data);
    }
  }

  void requestGameState(String gameId) {
    if (_socket != null && _isConnected) {
      _socket!.emit('request_game_state', {'gameId': gameId});
    }
  }

  void disconnect() {
    if (_socket != null) {
      _socket!.disconnect();
      _socket = null;
      _isConnected = false;
    }
  }

  void clearCallbacks() {
    onGameStateUpdate = null;
    onPieceScored = null;
    onPlayerJoined = null;
    onPlayerLeft = null;
    onGameStarted = null;
    onGameEnded = null;
    onMinigameStarted = null;
    onMinigameQuestion = null;
    onMinigameEnded = null;
    onBettingStarted = null;
    onBettingEnded = null;
    onHardwareUpdate = null;
    onError = null;
  }
}