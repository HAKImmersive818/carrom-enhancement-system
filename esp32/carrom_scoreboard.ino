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

// Init Bluetooth
BluetoothSerial SerialBT;

// Init LCD (0x27 = default I2C address, may differ)
LiquidCrystal_I2C lcd(0x27, 16, 2);

// Init RGB sensor
Adafruit_TCS34725 tcs = Adafruit_TCS34725();

// Game state
int player1Score = 0;
int player2Score = 0;
String currentPlayer = "P1";
bool gameActive = true;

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
    lcd.print("P1:0   P2:0");
  } else {
    Serial.println("No TCS34725 found");
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Sensor: ERROR");
    while (1); // Stop execution
  }
  
  // Initialize IR sensor pin if available
  pinMode(IR_SENSOR_PIN, INPUT);
  
  delay(1000);
}

void loop() {
  // Check for color detection periodically
  if (millis() - lastColorCheck > colorCheckInterval && gameActive) {
    uint16_t r, g, b, c;
    tcs.getRawData(&r, &g, &b, &c);
    
    if (coinDetected()) { // use IR or timing
      String pieceType = "";
      int scoreValue = 0;
      
      if (isBlack(r, g, b)) {
        pieceType = "black";
        scoreValue = 10; // Updated scoring
      } else if (isWhite(r, g, b)) {
        pieceType = "white";
        scoreValue = 20; // Updated scoring
      } else if (isPink(r, g, b)) {
        pieceType = "red"; // Queen piece
        scoreValue = 50;
      }
      
      if (scoreValue > 0) {
        // Update current player score
        if (currentPlayer == "P1") {
          player1Score += scoreValue;
        } else {
          player2Score += scoreValue;
        }
        
        // Update LCD display
        updateLCDScores();
        
        // Send to app via Bluetooth
        String msg = "SCORE:" + currentPlayer + ":" + pieceType + ":" + String(scoreValue) + ":P1_" + String(player1Score) + ":P2_" + String(player2Score);
        SerialBT.println(msg);
        Serial.println("Sent: " + msg);
        
        // Switch player turn
        currentPlayer = (currentPlayer == "P1") ? "P2" : "P1";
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
  lcd.print("P1:" + String(player1Score) + "  P2:" + String(player2Score));
  lcd.setCursor(0, 1);
  lcd.print("Turn: " + currentPlayer);
}

// Handle Bluetooth commands from app
void handleBluetoothCommand(String command) {
  if (command == "RESET") {
    player1Score = 0;
    player2Score = 0;
    currentPlayer = "P1";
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
  }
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