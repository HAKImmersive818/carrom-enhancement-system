/*
 * Carrom Digital Scoreboard - ESP32 Code
 * 
 * Hardware Setup:
 * - ESP32 Development Board
 * - TCS34725 RGB Color Sensor
 * - 16x2 I2C LCD Display
 * 
 * Connections:
 * TCS34725:
 *   VCC -> 3.3V
 *   GND -> GND
 *   SDA -> GPIO 21
 *   SCL -> GPIO 22
 * 
 * LCD (I2C):
 *   VCC -> 5V
 *   GND -> GND
 *   SDA -> GPIO 21
 *   SCL -> GPIO 22
 */

#include "BluetoothSerial.h"
#include <Wire.h>
#include <Adafruit_TCS34725.h>
#include <LiquidCrystal_I2C.h>
#include <WiFi.h>
#include <WebSocketsClient.h>

// WiFi credentials - UPDATE THESE!
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* websocket_server = "192.168.1.100"; // IP of your computer running the server
const int websocket_port = 8080;

// WebSocket client
WebSocketsClient webSocket;

// Init Bluetooth
BluetoothSerial SerialBT;

// Init LCD (0x27 = default I2C address, may differ)
LiquidCrystal_I2C lcd(0x27, 16, 2);

// Init RGB sensor
Adafruit_TCS34725 tcs = Adafruit_TCS34725();

// Game state
String currentGameId = "";
int player1Score = 0;
int player2Score = 0;
String currentPlayer = "P1";
bool gameActive = false;
bool wifiConnected = false;

// Timing variables
unsigned long lastColorCheck = 0;
unsigned long colorCheckInterval = 500; // Check every 500ms
String lastDetectedColor = "";
int colorStabilityCount = 0;

// IR sensor for coin detection (if available)
const int IR_SENSOR_PIN = 2; // Digital pin for IR sensor

void setup() {
  Serial.begin(115200);
  
  // Initialize Bluetooth
  SerialBT.begin("CarromBoard"); // Bluetooth device name
  Serial.println("Bluetooth device started, ready to pair!");
  
  // Initialize I2C
  Wire.begin();
  
  // Initialize LCD
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Carrom Ready!");
  lcd.setCursor(0, 1);
  lcd.print("BT: CarromBoard");
  delay(2000);
  
  // Initialize color sensor
  if (tcs.begin()) {
    Serial.println("TCS34725 sensor found");
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Sensor: OK");
    lcd.setCursor(0, 1);
    lcd.print("Connecting WiFi...");
  } else {
    Serial.println("No TCS34725 found");
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Sensor: ERROR");
    while (1); // Stop execution
  }
  
  // Initialize IR sensor pin if available
  pinMode(IR_SENSOR_PIN, INPUT);
  
  // Connect to WiFi
  connectToWiFi();
  
  // Initialize WebSocket
  if (wifiConnected) {
    webSocket.begin(websocket_server, websocket_port, "/");
    webSocket.onEvent(webSocketEvent);
    webSocket.setReconnectInterval(5000);
    
    // Register as hardware device
    webSocket.onConnected([]() {
      String registerMsg = "{\"type\":\"register\",\"device\":\"esp32_scoreboard\"}";
      webSocket.sendTXT(registerMsg);
      Serial.println("WebSocket connected and registered");
    });
  }
  
  delay(1000);
}

void loop() {
  // Handle WebSocket
  webSocket.loop();
  
  // Check for color detection periodically
  if (millis() - lastColorCheck > colorCheckInterval && gameActive && currentGameId != "") {
    uint16_t r, g, b, c;
    tcs.getRawData(&r, &g, &b, &c);
    
    if (coinDetected()) { // use IR or timing
      String pieceType = "";
      String pocket = "manual"; // Default pocket, could be enhanced with position detection
      
      if (isBlack(r, g, b)) {
        pieceType = "black";
      } else if (isWhite(r, g, b)) {
        pieceType = "white";
      } else if (isPink(r, g, b)) {
        pieceType = "red"; // Queen piece
      }
      
      if (pieceType != "") {
        // Send scoring event to server via WebSocket
        String scoreMsg = "{";
        scoreMsg += "\"type\":\"piece_scored\",";
        scoreMsg += "\"gameId\":\"" + currentGameId + "\",";
        scoreMsg += "\"pieceColor\":\"" + pieceType + "\",";
        scoreMsg += "\"pocket\":\"" + pocket + "\"";
        scoreMsg += "}";
        
        webSocket.sendTXT(scoreMsg);
        Serial.println("WebSocket sent: " + scoreMsg);
        
        // Also send via Bluetooth for compatibility
        String btMsg = "SCORE:" + currentPlayer + ":" + pieceType + ":P1_" + String(player1Score) + ":P2_" + String(player2Score);
        SerialBT.println(btMsg);
        Serial.println("Bluetooth sent: " + btMsg);
        
        // Update local display
        updateLCDScores();
        
        delay(2000); // Prevent multiple detections
      }
    }
    
    lastColorCheck = millis();
  }
  
  // Check for Bluetooth commands
  if (SerialBT.available()) {
    String command = SerialBT.readString();
    command.trim();
    handleBluetoothCommand(command);
  }
  
  delay(100);
}



// Check if coin/piece is detected
bool coinDetected() {
  // Option 1: Use IR sensor if available
  // return digitalRead(IR_SENSOR_PIN) == LOW;
  
  // Option 2: Use color sensor readings (detect significant change)
  uint16_t r, g, b, c;
  tcs.getRawData(&r, &g, &b, &c);
  
  // Simple detection based on clear channel intensity
  return c > 1000; // Adjust threshold based on testing
}

// Color detection functions
bool isBlack(uint16_t r, uint16_t g, uint16_t b) {
  // Convert to RGB 0-255 scale
  float red = (float)r / 65535.0 * 255.0;
  float green = (float)g / 65535.0 * 255.0;
  float blue = (float)b / 65535.0 * 255.0;
  
  // Black pieces are typically dark across all channels
  return (red < 80 && green < 80 && blue < 80);
}

bool isWhite(uint16_t r, uint16_t g, uint16_t b) {
  // Convert to RGB 0-255 scale
  float red = (float)r / 65535.0 * 255.0;
  float green = (float)g / 65535.0 * 255.0;
  float blue = (float)b / 65535.0 * 255.0;
  
  // White pieces are bright across all channels
  return (red > 180 && green > 180 && blue > 180);
}

bool isPink(uint16_t r, uint16_t g, uint16_t b) {
  // Convert to RGB 0-255 scale
  float red = (float)r / 65535.0 * 255.0;
  float green = (float)g / 65535.0 * 255.0;
  float blue = (float)b / 65535.0 * 255.0;
  
  // Pink/red pieces have higher red component
  return (red > 150 && green < 100 && blue < 100);
}

// Update LCD with current scores
void updateLCDScores() {
  lcd.clear();
  lcd.setCursor(0, 0);
  
  if (!wifiConnected) {
    lcd.print("WiFi: Disconnected");
    lcd.setCursor(0, 1);
    lcd.print("Check connection");
    return;
  }
  
  if (currentGameId == "") {
    lcd.print("No Active Game");
    lcd.setCursor(0, 1);
    lcd.print("Waiting for game...");
    return;
  }
  
  lcd.print("P1:" + String(player1Score) + "  P2:" + String(player2Score));
  lcd.setCursor(0, 1);
  lcd.print("Turn: " + currentPlayer + (gameActive ? "" : " PAUSED"));
}

// Handle Bluetooth commands from app
void handleBluetoothCommand(String command) {
  if (command == "RESET") {
    player1Score = 0;
    player2Score = 0;
    currentPlayer = "P1";
    gameActive = false;
    currentGameId = "";
    updateLCDScores();
    SerialBT.println("RESET:OK");
  } else if (command == "STATUS") {
    String status = "STATUS:P1_" + String(player1Score) + ":P2_" + String(player2Score) + ":" + currentPlayer;
    SerialBT.println(status);
  } else if (command.startsWith("PLAYER:")) {
    // Set current player: PLAYER:P1 or PLAYER:P2
    String player = command.substring(7);
    if (player == "P1" || player == "P2") {
      currentPlayer = player;
      updateLCDScores();
      SerialBT.println("PLAYER:OK:" + player);
    }
  } else if (command.startsWith("GAME:")) {
    // Set current game ID: GAME:game_123456
    currentGameId = command.substring(5);
    gameActive = true;
    Serial.println("Game ID set to: " + currentGameId);
    SerialBT.println("GAME:OK:" + currentGameId);
    updateLCDScores();
  }
}

// WebSocket event handler
void webSocketEvent(WStype_t type, uint8_t * payload, size_t length) {
    switch(type) {
        case WStype_DISCONNECTED:
            Serial.println("WebSocket disconnected");
            wifiConnected = false;
            updateLCDScores();
            break;
        case WStype_CONNECTED:
            Serial.println("WebSocket connected");
            wifiConnected = true;
            updateLCDScores();
            break;
        case WStype_TEXT:
            Serial.printf("WebSocket received: %s\n", payload);
            handleWebSocketMessage((char*)payload);
            break;
        case WStype_ERROR:
            Serial.println("WebSocket error");
            break;
    }
}

// Handle WebSocket messages from server
void handleWebSocketMessage(String message) {
    // Parse JSON message
    if (message.indexOf("\"type\":\"set_game\"") >= 0) {
        // Extract gameId from message like: {"type":"set_game","gameId":"game_123"}
        int gameIdStart = message.indexOf("\"gameId\":\"") + 10;
        int gameIdEnd = message.indexOf("\"", gameIdStart);
        if (gameIdStart > 9 && gameIdEnd > gameIdStart) {
            currentGameId = message.substring(gameIdStart, gameIdEnd);
            gameActive = true;
            Serial.println("Game ID set to: " + currentGameId);
            updateLCDScores();
        }
    } else if (message.indexOf("\"type\":\"registration_success\"") >= 0) {
        Serial.println("Device registered successfully with server");
    }
}

// WiFi connection function
void connectToWiFi() {
  Serial.println("Connecting to WiFi...");
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("");
    Serial.println("WiFi connected");
    Serial.println("IP address: " + WiFi.localIP().toString());
    wifiConnected = true;
    
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi: Connected");
    lcd.setCursor(0, 1);
    lcd.print(WiFi.localIP().toString().substring(0, 16));
    delay(2000);
  } else {
    Serial.println("");
    Serial.println("WiFi connection failed");
    wifiConnected = false;
    
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi: FAILED");
    lcd.setCursor(0, 1);
    lcd.print("Check credentials");
    delay(3000);
  }
  
  updateLCDScores();
}

// Debug function to print raw sensor values
void printSensorValues() {
  uint16_t r, g, b, c;
  tcs.getRawData(&r, &g, &b, &c);
  
  Serial.println("Raw values:");
  Serial.println("R: " + String(r) + " G: " + String(g) + " B: " + String(b) + " C: " + String(c));
  
  // Convert to 0-255 scale
  float red = (float)r / 65535.0 * 255.0;
  float green = (float)g / 65535.0 * 255.0;
  float blue = (float)b / 65535.0 * 255.0;
  
  Serial.println("RGB (0-255): R:" + String(red) + " G:" + String(green) + " B:" + String(blue));
}