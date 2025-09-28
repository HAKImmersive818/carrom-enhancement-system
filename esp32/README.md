# ESP32 Carrom Scoreboard

## Required Libraries

Install these libraries through the Arduino IDE Library Manager:

1. **WiFi** (Built-in with ESP32)
2. **WebSocketsClient** by Markus Sattler
3. **ArduinoJson** by Benoit Blanchon
4. **LiquidCrystal I2C** by Frank de Brabander
5. **Adafruit TCS34725** by Adafruit

## Installation Steps

1. Open Arduino IDE
2. Go to **File > Preferences**
3. Add ESP32 board URL: `https://dl.espressif.com/dl/package_esp32_index.json`
4. Go to **Tools > Board > Boards Manager**
5. Search for "ESP32" and install
6. Select **ESP32 Dev Module** from **Tools > Board**

## Wiring Diagram

```
ESP32 Pin    Component    Wire Color
---------    ---------    ----------
3.3V         TCS34725 VCC    Red
GND          TCS34725 GND    Black
GPIO 21      TCS34725 SDA    Blue
GPIO 22      TCS34725 SCL    Yellow

5V           LCD VCC         Red
GND          LCD GND         Black
GPIO 21      LCD SDA         Blue
GPIO 22      LCD SCL         Yellow
```

## Configuration

1. Update WiFi credentials in the code:
   ```cpp
   const char* ssid = "YOUR_WIFI_SSID";
   const char* password = "YOUR_WIFI_PASSWORD";
   ```

2. Update server IP address:
   ```cpp
   const char* websocket_server = "192.168.1.100"; // Your server IP
   ```

## Color Calibration

The color sensor needs to be calibrated for accurate piece detection:

1. Upload the code to ESP32
2. Open Serial Monitor (115200 baud)
3. Type `calibrate` and press Enter
4. Follow the on-screen instructions to calibrate each piece color

## Features

- **Automatic Piece Detection**: Uses TCS34725 color sensor
- **Real-time Score Display**: 16x2 LCD shows live scores
- **WiFi Connectivity**: Connects to game server via WebSocket
- **Color Stability**: Requires multiple consistent readings
- **Game State Tracking**: Shows current player and game status

## Troubleshooting

### Sensor Not Found
- Check wiring connections
- Verify I2C address (run I2C scanner)
- Ensure 3.3V power supply

### WiFi Connection Issues
- Check SSID and password
- Ensure ESP32 is in range
- Check serial monitor for connection status

### Color Detection Problems
- Run calibration routine
- Adjust lighting conditions
- Clean sensor surface
- Check piece placement

## Serial Commands

- `calibrate` - Start color calibration
- `test` - Show raw sensor readings

## LCD Display Format

```
Line 1: A:XXX  B:XXX  (Team scores)
Line 2: Turn: PlayerName
```

During piece detection:
```
Line 1: Piece Detected!
Line 2: [color] piece
```