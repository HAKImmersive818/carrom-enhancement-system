import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter_bluetooth_serial/flutter_bluetooth_serial.dart';

class BluetoothService {
  BluetoothConnection? _connection;
  bool _isConnected = false;
  bool _isConnecting = false;
  
  // Event callbacks
  Function(String player, String pieceType, int score, int p1Score, int p2Score)? onScoreUpdate;
  Function(String message)? onStatusUpdate;
  Function(String color, int r, int g, int b)? onColorDetected;
  Function(String message)? onLcdUpdate;
  Function(String error)? onError;

  bool get isConnected => _isConnected;
  bool get isConnecting => _isConnecting;

  Future<List<BluetoothDevice>> getPairedDevices() async {
    try {
      return await FlutterBluetoothSerial.instance.getBondedDevices();
    } catch (e) {
      if (onError != null) {
        onError!('Error getting paired devices: $e');
      }
      return [];
    }
  }

  Future<bool> connectToDevice(BluetoothDevice device) async {
    if (_isConnecting || _isConnected) {
      return _isConnected;
    }

    _isConnecting = true;
    
    try {
      _connection = await BluetoothConnection.toAddress(device.address);
      _isConnected = true;
      _isConnecting = false;
      
      // Listen for incoming data
      _connection!.input!.listen(_onDataReceived, onError: (error) {
        if (onError != null) {
          onError!('Bluetooth data error: $error');
        }
        _handleDisconnection();
      }, onDone: () {
        _handleDisconnection();
      });
      
      // Send initial connection confirmation
      await sendCommand('CONNECT');
      
      return true;
    } catch (e) {
      _isConnecting = false;
      if (onError != null) {
        onError!('Error connecting to device: $e');
      }
      return false;
    }
  }

  Future<bool> connectToCarromBoard() async {
    try {
      final devices = await getPairedDevices();
      final carromDevice = devices.where((device) => 
        device.name == 'CarromBoard' || 
        device.name?.contains('ESP32') == true ||
        device.name?.contains('Carrom') == true
      ).firstOrNull;
      
      if (carromDevice == null) {
        if (onError != null) {
          onError!('CarromBoard not found in paired devices. Please pair your ESP32 first.');
        }
        return false;
      }
      
      return await connectToDevice(carromDevice);
    } catch (e) {
      if (onError != null) {
        onError!('Error finding CarromBoard: $e');
      }
      return false;
    }
  }

  void _onDataReceived(Uint8List data) {
    final message = String.fromCharCodes(data).trim();
    print('Received from ESP32: $message');
    
    try {
      if (message.startsWith('SCORE:')) {
        _parseScoreMessage(message);
      } else if (message.startsWith('STATUS:')) {
        _parseStatusMessage(message);
      } else if (message.startsWith('COLOR:')) {
        _parseColorMessage(message);
      } else if (message.startsWith('LCD:')) {
        _parseLcdMessage(message);
      } else if (message.startsWith('ERROR:')) {
        _parseErrorMessage(message);
      } else {
        // General status update
        if (onStatusUpdate != null) {
          onStatusUpdate!(message);
        }
      }
    } catch (e) {
      if (onError != null) {
        onError!('Error parsing message: $e');
      }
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
    // Format: STATUS:Game started / STATUS:Waiting for pieces
    final status = message.substring(7); // Remove "STATUS:" prefix
    if (onStatusUpdate != null) {
      onStatusUpdate!(status);
    }
  }

  void _parseColorMessage(String message) {
    // Format: COLOR:red:255:0:0
    final parts = message.split(':');
    if (parts.length >= 5) {
      final color = parts[1];
      final r = int.tryParse(parts[2]) ?? 0;
      final g = int.tryParse(parts[3]) ?? 0;
      final b = int.tryParse(parts[4]) ?? 0;
      
      if (onColorDetected != null) {
        onColorDetected!(color, r, g, b);
      }
    }
  }

  void _parseLcdMessage(String message) {
    // Format: LCD:P1: 30 P2: 20
    final lcdText = message.substring(4); // Remove "LCD:" prefix
    if (onLcdUpdate != null) {
      onLcdUpdate!(lcdText);
    }
  }

  void _parseErrorMessage(String message) {
    // Format: ERROR:Sensor not responding
    final error = message.substring(6); // Remove "ERROR:" prefix
    if (onError != null) {
      onError!('ESP32 Error: $error');
    }
  }

  void _handleDisconnection() {
    _isConnected = false;
    _isConnecting = false;
    _connection = null;
    
    if (onStatusUpdate != null) {
      onStatusUpdate!('Disconnected from CarromBoard');
    }
  }

  Future<void> sendCommand(String command) async {
    if (_connection != null && _isConnected) {
      try {
        _connection!.output.add(Uint8List.fromList(utf8.encode(command + '\n')));
        await _connection!.output.allSent;
        print('Sent to ESP32: $command');
      } catch (e) {
        if (onError != null) {
          onError!('Error sending command: $e');
        }
      }
    } else {
      if (onError != null) {
        onError!('Not connected to device');
      }
    }
  }

  // Game control commands
  Future<void> startGame() async {
    await sendCommand('START');
  }

  Future<void> resetGame() async {
    await sendCommand('RESET');
  }

  Future<void> pauseGame() async {
    await sendCommand('PAUSE');
  }

  Future<void> resumeGame() async {
    await sendCommand('RESUME');
  }

  Future<void> requestStatus() async {
    await sendCommand('STATUS');
  }

  Future<void> setCurrentPlayer(String player) async {
    await sendCommand('PLAYER:$player');
  }

  Future<void> updateScore(String player, int score) async {
    await sendCommand('SCORE_UPDATE:$player:$score');
  }

  Future<void> displayMessage(String message) async {
    await sendCommand('DISPLAY:$message');
  }

  Future<void> calibrateSensor() async {
    await sendCommand('CALIBRATE');
  }

  Future<void> testSensor() async {
    await sendCommand('TEST_SENSOR');
  }

  Future<void> setGameMode(String mode) async {
    // Mode can be: PRACTICE, MATCH, TOURNAMENT
    await sendCommand('MODE:$mode');
  }

  void disconnect() {
    if (_connection != null) {
      _connection!.close();
      _connection = null;
      _isConnected = false;
      _isConnecting = false;
    }
  }

  void clearCallbacks() {
    onScoreUpdate = null;
    onStatusUpdate = null;
    onColorDetected = null;
    onLcdUpdate = null;
    onError = null;
  }
}