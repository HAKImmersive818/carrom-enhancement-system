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

  Future<Map<String, dynamic>> scoreManual(String gameId, String playerId, String pieceType, String method) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/game/$gameId/score'),
      headers: _headers,
      body: jsonEncode({
        'playerId': playerId,
        'pieceType': pieceType,
        'method': method,
      }),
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

  Future<Map<String, dynamic>> endMinigame(String minigameId, String organizerId) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/minigame/$minigameId/end'),
      headers: _headers,
      body: jsonEncode({
        'organizerId': organizerId,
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

  Future<Map<String, dynamic>> resolveBetting(String bettingId, String organizerId, Map<String, dynamic> results) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/betting/$bettingId/resolve'),
      headers: _headers,
      body: jsonEncode({
        'organizerId': organizerId,
        'results': results,
      }),
    );
    return _handleResponse(response);
  }

  Future<List<dynamic>> getActiveBets(String playerId) async {
    final response = await _client.get(
      Uri.parse('$baseUrl/betting/player/$playerId/active'),
      headers: _headers,
    );
    final data = _handleResponse(response);
    return data as List<dynamic>;
  }

  Future<List<dynamic>> getBettingHistory(String playerId, {int limit = 50}) async {
    final response = await _client.get(
      Uri.parse('$baseUrl/betting/player/$playerId/history?limit=$limit'),
      headers: _headers,
    );
    final data = _handleResponse(response);
    return data as List<dynamic>;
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

  Future<Map<String, dynamic>> getSimulatorState(String simId) async {
    final response = await _client.get(
      Uri.parse('$baseUrl/simulator/$simId/state'),
      headers: _headers,
    );
    return _handleResponse(response);
  }

  Future<Map<String, dynamic>> resetSimulator(String simId) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/simulator/$simId/reset'),
      headers: _headers,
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

  Future<Map<String, dynamic>> calibrateHardware(String deviceId) async {
    final response = await _client.post(
      Uri.parse('$baseUrl/hardware/$deviceId/calibrate'),
      headers: _headers,
    );
    return _handleResponse(response);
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