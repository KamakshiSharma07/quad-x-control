/*
 * QUAD-X | 8-DOF Quadruped Robot ESP32 WebSocket Firmware (Reference Template)
 *
 * Hardware:
 *   - ESP32 DevKit v1 (or ESP32-S3)
 *   - Strictly 8 Servo Motors (4 legs × 2 joints: HIP + KNEE)
 *   - Optional IMU: MPU6050 (I2C SDA=21, SCL=22)
 *   - Independent PHYSICAL Emergency Stop switch wired to GPIO 34 (active LOW, cuts servo power rail via relay/MOSFET!)
 *   - Battery voltage divider on ADC GPIO 35 (e.g. 2S LiPo 8.4V max -> 3.3V ADC max)
 *
 * Libraries required (Arduino Library Manager):
 *   - WebSockets by Markus Sattler (Links2004)
 *   - ArduinoJson (v7)
 *   - ESP32Servo
 */

#include <WiFi.h>
#include <WebSocketsServer.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>

const char* AP_SSID = "QUAD-X-ROBOT";
const char* AP_PASS = "quadx1234"; // Change before deployment

WebSocketsServer webSocket = WebSocketsServer(81); // ws://192.168.4.1:81

// Pinout matches default QUAD-X dashboard config
const uint8_t SERVO_PINS[8] = {
  13, // 0: FL_HIP
  12, // 1: FL_KNEE
  14, // 2: FR_HIP
  27, // 3: FR_KNEE
  26, // 4: RL_HIP
  25, // 5: RL_KNEE
  33, // 6: RR_HIP
  32  // 7: RR_KNEE
};

const char* SERVO_NAMES[8] = {
  "FL_HIP", "FL_KNEE", "FR_HIP", "FR_KNEE",
  "RL_HIP", "RL_KNEE", "RR_HIP", "RR_KNEE"
};

const uint8_t PIN_HW_ESTOP = 34;     // Physical emergency stop input (external pull-up)
const uint8_t PIN_SERVO_PWR = 23;    // Drives servo rail MOSFET/relay gate (HIGH = enabled)
const uint8_t PIN_BATT_ADC = 35;     // Voltage divider input

Servo servos[8];
float currentAngles[8] = {90, 90, 90, 90, 90, 90, 90, 90};
bool estopActive = false;
unsigned long lastRxMs = 0;
unsigned long lastTelemetryMs = 0;
const unsigned long HEARTBEAT_TIMEOUT_MS = 3500;

void applyEstop(bool active, const char* reason) {
  estopActive = active;
  digitalWrite(PIN_SERVO_PWR, active ? LOW : HIGH);
  if (active) {
    for (int i = 0; i < 8; i++) servos[i].detach();
  } else {
    for (int i = 0; i < 8; i++) {
      servos[i].attach(SERVO_PINS[i], 500, 2500);
      servos[i].write(constrain((int)currentAngles[i], 10, 170));
    }
  }
  JsonDocument doc;
  doc["type"] = "ESTOP_STATE";
  doc["active"] = active;
  doc["reason"] = reason;
  String out;
  serializeJson(doc, out);
  webSocket.broadcastTXT(out);
}

void onWsEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_TEXT) {
    lastRxMs = millis();
    JsonDocument doc;
    DeserializationError err = deserializeJson(doc, payload, length);
    if (err) return;

    const char* msgType = doc["type"] | "";

    if (strcmp(msgType, "PING") == 0) {
      webSocket.sendTXT(num, "{\"type\":\"PONG\"}");
      return;
    }

    if (strcmp(msgType, "ESTOP") == 0) {
      bool act = doc["active"] | true;
      const char* reason = doc["reason"] | "Dashboard E-Stop";
      applyEstop(act, reason);
      return;
    }

    if (strcmp(msgType, "SET_SERVOS") == 0 && !estopActive) {
      JsonObject s = doc["servos"];
      for (int i = 0; i < 8; i++) {
        if (!s[SERVO_NAMES[i]].isNull()) {
          float ang = s[SERVO_NAMES[i]].as<float>();
          if (!isnan(ang) && ang >= 10.0f && ang <= 170.0f) {
            currentAngles[i] = ang;
            servos[i].write((int)round(ang));
          }
        }
      }
    }
  }
}

void sendTelemetry() {
  JsonDocument doc;
  doc["type"] = "TELEMETRY";
  // Adjust divider factor to match your physical resistors!
  float rawV = analogRead(PIN_BATT_ADC) * (3.3f / 4095.0f) * 3.0f;
  doc["batteryVoltage"] = rawV;
  doc["uptimeSec"] = millis() / 1000;
  doc["wifiRssiDbm"] = WiFi.RSSI();
  JsonObject s = doc["servos"].to<JsonObject>();
  for (int i = 0; i < 8; i++) s[SERVO_NAMES[i]] = currentAngles[i];

  String out;
  serializeJson(doc, out);
  webSocket.broadcastTXT(out);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_HW_ESTOP, INPUT);
  pinMode(PIN_SERVO_PWR, OUTPUT);
  digitalWrite(PIN_SERVO_PWR, HIGH);

  for (int i = 0; i < 8; i++) {
    servos[i].setPeriodHertz(50);
    servos[i].attach(SERVO_PINS[i], 500, 2500);
    servos[i].write(90);
  }

  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("QUAD-X AP IP: ");
  Serial.println(WiFi.softAPIP()); // Default 192.168.4.1

  webSocket.begin();
  webSocket.onEvent(onWsEvent);
  lastRxMs = millis();
}

void loop() {
  webSocket.loop();

  // Independent hardware E-stop switch check
  if (digitalRead(PIN_HW_ESTOP) == LOW && !estopActive) {
    applyEstop(true, "Physical hardware E-Stop switch pressed");
  }

  // Communication heartbeat watchdog
  if (!estopActive && webSocket.connectedClients() > 0 && millis() - lastRxMs > HEARTBEAT_TIMEOUT_MS) {
    applyEstop(true, "WebSocket heartbeat timeout");
  }

  if (millis() - lastTelemetryMs >= 250) {
    lastTelemetryMs = millis();
    sendTelemetry();
  }
}
