/**
 * AgriSmart - ESP32 Agricultural IoT Node Firmware
 * Author: Antigravity AI
 * 
 * Hardware Connections (ESP32 DevKit V1):
 * - Capacitive Soil Moisture Sensor (v1.2):
 *   - VCC -> 3.3V
 *   - GND -> GND
 *   - AOUT -> GPIO 34 (ADC1_CH6)
 * - pH Electrode Sensor Module (PE-4502C):
 *   - VCC -> 5V (or VIN)
 *   - GND -> GND
 *   - PO (pH Analog Out) -> GPIO 35 (ADC1_CH7)
 * - 5V Single-Channel Relay (Water Pump Controller):
 *   - VCC -> 5V
 *   - GND -> GND
 *   - IN (Control Signal) -> GPIO 23 (Digital Out)
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// ==========================================
// ⚙️ USER CONFIGURATION - UPDATE THESE VALUE
// ==========================================
const char* WIFI_SSID     = "YOUR_WIFI_NAME";     // Change to your Wi-Fi name
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD"; // Change to your Wi-Fi password

// Your Node.js backend server URL (Use local computer IP or your deployed cloud backend URL)
// For local testing: find your laptop's IP address (e.g. 192.168.1.100) using 'ipconfig'
const char* BACKEND_SERVER = "http://192.168.1.100:5000"; 

// Paste your active Farm ID from your browser URL or dashboard here
const char* FARM_WORKSPACE_ID = "64ab68125d9245d587cfac5a"; 

// Send sensor data every 15 seconds (15000 ms)
const unsigned long TELEMETRY_INTERVAL_MS = 15000;
// Poll for pump commands every 5 seconds (5000 ms)
const unsigned long COMMAND_POLL_INTERVAL_MS = 5000;

// ==========================================
// 🔌 PIN CONFIGURATIONS
// ==========================================
const int SOIL_MOISTURE_PIN = 34; // GPIO 34 (Analog In)
const int SOIL_PH_PIN       = 35; // GPIO 35 (Analog In)
const int PUMP_RELAY_PIN    = 23; // GPIO 23 (Digital Out)

// Calibration Constants (Adjust based on sensor dry/wet readings)
const int MOISTURE_AIR_VALUE  = 3200; // Value read in dry air (approx 0% moisture)
const int MOISTURE_WATER_VALUE = 1300; // Value read in water (approx 100% moisture)

unsigned long lastTelemetryTime = 0;
unsigned long lastCommandPollTime = 0;

void setup() {
  Serial.begin(115200);
  delay(1000);

  // Initialize output pins
  pinMode(PUMP_RELAY_PIN, OUTPUT);
  digitalWrite(PUMP_RELAY_PIN, LOW); // Start with pump OFF

  Serial.println("\n==================================");
  Serial.println("AgriSmart IoT DevKit V1 Initialized");
  Serial.println("==================================");

  connectToWiFi();
}

void loop() {
  // Maintain Wi-Fi connection
  if (WiFi.status() != WL_CONNECTED) {
    connectToWiFi();
  }

  unsigned long currentMillis = millis();

  // 1. Send Telemetry Data
  if (currentMillis - lastTelemetryTime >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryTime = currentMillis;
    sendTelemetry();
  }

  // 2. Poll for Pump Commands
  if (currentMillis - lastCommandPollTime >= COMMAND_POLL_INTERVAL_MS) {
    lastCommandPollTime = currentMillis;
    pollPumpCommand();
  }
}

// ==========================================
// 📶 WI-FI MANAGEMENT
// ==========================================
void connectToWiFi() {
  Serial.print("Connecting to Wi-Fi: ");
  Serial.println(WIFI_SSID);
  
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 15) {
    delay(1000);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nConnected to Wi-Fi network!");
    Serial.print("ESP32 IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\nFailed to connect to Wi-Fi. Will retry in loop.");
  }
}

// ==========================================
// 📊 TELEMETRY TRANSMISSION (HTTP POST)
// ==========================================
void sendTelemetry() {
  if (WiFi.status() != WL_CONNECTED) return;

  // 1. Read Soil Moisture (Average of 10 samples to eliminate noise)
  long moistureRaw = 0;
  for (int i = 0; i < 10; i++) {
    moistureRaw += analogRead(SOIL_MOISTURE_PIN);
    delay(10);
  }
  moistureRaw /= 10;

  // Map analog value to 0-100% moisture
  float moisturePct = map(moistureRaw, MOISTURE_AIR_VALUE, MOISTURE_WATER_VALUE, 0, 100);
  if (moisturePct < 0) moisturePct = 0;
  if (moisturePct > 100) moisturePct = 100;

  // 2. Read pH Sensor (Average of 10 samples)
  long phRaw = 0;
  for (int i = 0; i < 10; i++) {
    phRaw += analogRead(SOIL_PH_PIN);
    delay(10);
  }
  phRaw /= 10;

  // Convert raw ADC voltage to pH scale (Formula depends on calibration offset)
  // Assuming 0-3.3V mapped to 0-4095 ADC. Glass electrode neutral pH 7 is usually ~2.5V (offset).
  float voltage = (float)phRaw * 3.3 / 4095.0;
  float soilPh = 3.5 * voltage; // Typical mapping formula. Calibrate using buffer powders.
  if (soilPh < 0.0) soilPh = 0.0;
  if (soilPh > 14.0) soilPh = 14.0;

  // 3. Simulate supplementary secondary telemetry (Or connect real temperature/TDS probes if available)
  float waterTdsPpm = random(580, 680);
  float ambientTempC = random(26, 32);
  float humidityPct = random(55, 68);
  float solarVoltageV = random(21, 26);
  float solarCurrentA = random(2, 5);

  // 4. Construct JSON Package
  StaticJsonDocument<500> doc;
  doc["farmId"] = FARM_WORKSPACE_ID;
  doc["soilMoisturePct"] = moisturePct;
  doc["soilPh"] = soilPh;
  doc["waterTdsPpm"] = waterTdsPpm;
  doc["ambientTempC"] = ambientTempC;
  doc["humidityPct"] = humidityPct;
  doc["solarVoltageV"] = solarVoltageV;
  doc["solarCurrentA"] = solarCurrentA;

  String jsonString;
  serializeJson(doc, jsonString);

  // 5. Send POST request
  HTTPClient http;
  String url = String(BACKEND_SERVER) + "/api/hardware/telemetry";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");

  Serial.print("Sending Telemetry to API: ");
  Serial.println(jsonString);

  int httpCode = http.POST(jsonString);

  if (httpCode > 0) {
    String response = http.getString();
    Serial.print("HTTP Status: ");
    Serial.println(httpCode);
    Serial.print("Server Response: ");
    Serial.println(response);
  } else {
    Serial.print("Error sending telemetry. HTTP error code: ");
    Serial.println(httpCode);
  }

  http.end();
}

// ==========================================
// 🔌 PUMP ACTUATION COMMANDS (HTTP GET)
// ==========================================
void pollPumpCommand() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  String url = String(BACKEND_SERVER) + "/api/hardware/pump-status?farmId=" + String(FARM_WORKSPACE_ID);
  http.begin(url);

  int httpCode = http.GET();

  if (httpCode == HTTP_CODE_OK) {
    String response = http.getString();
    
    StaticJsonDocument<200> doc;
    DeserializationError error = deserializeJson(doc, response);

    if (!error) {
      const char* pumpStatus = doc["pumpStatus"]; // "ON" or "OFF"
      const char* mode = doc["mode"];             // "manual" or "auto"

      Serial.print("Pump query success. Mode: ");
      Serial.print(mode);
      Serial.print(" | Target Status: ");
      Serial.println(pumpStatus);

      // Actuate hardware relay
      if (strcmp(pumpStatus, "ON") == 0) {
        digitalWrite(PUMP_RELAY_PIN, HIGH); // Turn relay ON (closes contacts, runs pump)
        Serial.println("⚡ PHYSICAL RELAY TOGGLED ON [GPIO 23 = HIGH]");
      } else {
        digitalWrite(PUMP_RELAY_PIN, LOW);  // Turn relay OFF
        Serial.println("❄️ PHYSICAL RELAY TOGGLED OFF [GPIO 23 = LOW]");
      }
    } else {
      Serial.println("Error parsing server command JSON.");
    }
  } else {
    Serial.print("Error polling pump command. HTTP status: ");
    Serial.println(httpCode);
  }

  http.end();
}
