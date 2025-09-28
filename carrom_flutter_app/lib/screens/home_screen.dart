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
  bool _isInitialized = false;

  @override
  void initState() {
    super.initState();
    // Initialize with random player ID and name
    final playerId = const Uuid().v4();
    _nameController.text = 'Player${DateTime.now().millisecondsSinceEpoch % 1000}';
    
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_isInitialized) {
        context.read<GameProvider>().initialize(playerId, _nameController.text);
        _isInitialized = true;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('🏆 Carrom Enhancement'),
        backgroundColor: Colors.brown,
      ),
      body: Consumer<GameProvider>(
        builder: (context, gameProvider, child) {
          return SingleChildScrollView(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  '🎯 Welcome to Enhanced Carrom!',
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
                    prefixIcon: Icon(Icons.person),
                  ),
                  onChanged: (value) {
                    // Update provider with new name if needed
                  },
                ),
                const SizedBox(height: 20),
                
                // Error Display
                if (gameProvider.lastError != null)
                  Card(
                    color: Colors.red.shade50,
                    child: Padding(
                      padding: const EdgeInsets.all(12.0),
                      child: Row(
                        children: [
                          const Icon(Icons.error, color: Colors.red),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              gameProvider.lastError!,
                              style: const TextStyle(color: Colors.red),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                
                if (gameProvider.lastError != null) const SizedBox(height: 20),
                
                // Game Controls
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      children: [
                        const Row(
                          children: [
                            Icon(Icons.games, color: Colors.brown),
                            SizedBox(width: 8),
                            Text('Game Controls', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                          ],
                        ),
                        const SizedBox(height: 15),
                        
                        // Current Game Status
                        if (gameProvider.currentGameId != null) ...[
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: Colors.green.shade50,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.green.shade200),
                            ),
                            child: Column(
                              children: [
                                Text('Game ID: ${gameProvider.currentGameId}'),
                                Text('Status: ${gameProvider.gameStatus}'),
                                Text('Players: ${gameProvider.players.length}'),
                              ],
                            ),
                          ),
                          const SizedBox(height: 10),
                          
                          Row(
                            children: [
                              Expanded(
                                child: ElevatedButton.icon(
                                  onPressed: gameProvider.gameStatus == 'waiting' 
                                    ? () async {
                                        final success = await gameProvider.startGame();
                                        if (success) {
                                          Navigator.pushNamed(context, '/game');
                                        }
                                      }
                                    : null,
                                  icon: const Icon(Icons.play_arrow),
                                  label: const Text('Start Game'),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: ElevatedButton.icon(
                                  onPressed: () {
                                    gameProvider.leaveGame();
                                  },
                                  icon: const Icon(Icons.exit_to_app),
                                  label: const Text('Leave Game'),
                                  style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
                                ),
                              ),
                            ],
                          ),
                        ] else ...[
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
                                    prefixIcon: Icon(Icons.pin),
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
                        const Row(
                          children: [
                            Icon(Icons.bluetooth, color: Colors.blue),
                            SizedBox(width: 8),
                            Text('ESP32 Hardware Status', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                          ],
                        ),
                        const SizedBox(height: 15),
                        
                        // Bluetooth Status
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: gameProvider.isBluetoothConnected 
                              ? Colors.green.shade50 
                              : Colors.red.shade50,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: gameProvider.isBluetoothConnected 
                                ? Colors.green.shade200 
                                : Colors.red.shade200,
                            ),
                          ),
                          child: Column(
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text('Status: ${gameProvider.hardwareStatus}'),
                                  Icon(
                                    gameProvider.isBluetoothConnected 
                                      ? Icons.bluetooth_connected 
                                      : Icons.bluetooth_disabled,
                                    color: gameProvider.isBluetoothConnected 
                                      ? Colors.green 
                                      : Colors.red,
                                  ),
                                ],
                              ),
                              
                              if (gameProvider.lastColorDetected != null) ...[
                                const SizedBox(height: 8),
                                Text('Last Color: ${gameProvider.lastColorDetected}'),
                              ],
                              
                              if (gameProvider.lcdDisplay != null) ...[
                                const SizedBox(height: 8),
                                Text('LCD: ${gameProvider.lcdDisplay}'),
                              ],
                            ],
                          ),
                        ),
                        
                        const SizedBox(height: 15),
                        
                        // Hardware Controls
                        Row(
                          children: [
                            Expanded(
                              child: ElevatedButton.icon(
                                onPressed: gameProvider.isBluetoothConnecting 
                                  ? null 
                                  : gameProvider.isBluetoothConnected
                                    ? gameProvider.disconnectBluetooth
                                    : gameProvider.connectBluetooth,
                                icon: gameProvider.isBluetoothConnecting
                                  ? const SizedBox(
                                      width: 16,
                                      height: 16,
                                      child: CircularProgressIndicator(strokeWidth: 2),
                                    )
                                  : Icon(gameProvider.isBluetoothConnected 
                                      ? Icons.bluetooth_disabled 
                                      : Icons.bluetooth),
                                label: Text(gameProvider.isBluetoothConnecting
                                  ? 'Connecting...'
                                  : gameProvider.isBluetoothConnected 
                                    ? 'Disconnect' 
                                    : 'Connect'),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: gameProvider.isBluetoothConnected 
                                    ? Colors.red 
                                    : Colors.blue,
                                ),
                              ),
                            ),
                            
                            if (gameProvider.isBluetoothConnected) ...[
                              const SizedBox(width: 10),
                              Expanded(
                                child: ElevatedButton.icon(
                                  onPressed: gameProvider.calibrateHardware,
                                  icon: const Icon(Icons.tune),
                                  label: const Text('Calibrate'),
                                ),
                              ),
                            ],
                          ],
                        ),
                        
                        // Live Scores
                        if (gameProvider.isBluetoothConnected) ...[
                          const SizedBox(height: 15),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: Colors.blue.shade50,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.blue.shade200),
                            ),
                            child: Column(
                              children: [
                                const Text('Live Hardware Scores', style: TextStyle(fontWeight: FontWeight.bold)),
                                const SizedBox(height: 8),
                                Text(gameProvider.getScoreDisplay(), style: const TextStyle(fontSize: 18)),
                                Text('Current Turn: ${gameProvider.currentPlayer}'),
                                const SizedBox(height: 8),
                                ElevatedButton.icon(
                                  onPressed: gameProvider.resetHardwareGame,
                                  icon: const Icon(Icons.refresh),
                                  label: const Text('Reset Scores'),
                                  style: ElevatedButton.styleFrom(backgroundColor: Colors.orange),
                                ),
                              ],
                            ),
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
                
                const SizedBox(height: 20),
                
                // Connection Info
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      children: [
                        const Row(
                          children: [
                            Icon(Icons.info, color: Colors.blue),
                            SizedBox(width: 8),
                            Text('Connection Info', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text('Player ID: ${gameProvider.playerId ?? 'Not set'}'),
                        Text('WebSocket: ${gameProvider.connectionStatus}'),
                        Text('Backend: http://10.0.2.2:3000 (emulator)'),
                        const Text('For physical device, update IP in services'),
                      ],
                    ),
                  ),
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