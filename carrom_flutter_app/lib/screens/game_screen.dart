import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/game_provider.dart';

class GameScreen extends StatelessWidget {
  const GameScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('🎮 Game Room'),
        backgroundColor: Colors.brown,
      ),
      body: Consumer<GameProvider>(
        builder: (context, gameProvider, child) {
          return Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Game Info
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      children: [
                        Text(
                          'Game ID: ${gameProvider.currentGameId ?? 'None'}',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        ),
                        Text('Status: ${gameProvider.gameStatus}'),
                        Text('Players: ${gameProvider.players.length}'),
                      ],
                    ),
                  ),
                ),
                
                const SizedBox(height: 20),
                
                // Players List
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Players:', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 10),
                        ...gameProvider.players.map((player) => ListTile(
                          leading: const Icon(Icons.person),
                          title: Text(player['name'] ?? 'Unknown'),
                          subtitle: Text('ID: ${player['id']}'),
                          trailing: gameProvider.isCurrentPlayer(player['id']) 
                            ? const Icon(Icons.star, color: Colors.gold)
                            : null,
                        )),
                      ],
                    ),
                  ),
                ),
                
                const SizedBox(height: 20),
                
                // Game Controls
                if (gameProvider.isGameActive) ...[
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16.0),
                      child: Column(
                        children: [
                          const Text('Game Active!', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                          const SizedBox(height: 10),
                          Text(gameProvider.getScoreDisplay()),
                          const SizedBox(height: 10),
                          if (gameProvider.isBluetoothConnected)
                            const Text('Hardware scoring active', style: TextStyle(color: Colors.green))
                          else
                            const Text('Manual scoring only', style: TextStyle(color: Colors.orange)),
                        ],
                      ),
                    ),
                  ),
                ] else ...[
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16.0),
                      child: Column(
                        children: [
                          const Text('Waiting for game to start...'),
                          const SizedBox(height: 10),
                          ElevatedButton(
                            onPressed: () async {
                              await gameProvider.startGame();
                            },
                            child: const Text('Start Game'),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
                
                const Spacer(),
                
                // Back Button
                ElevatedButton.icon(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.arrow_back),
                  label: const Text('Back to Home'),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}