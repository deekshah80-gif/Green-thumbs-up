// lib/services/api_service.dart
// Flutter API Service — connects Android app to Jeeva Record backend
// Place this file in your Flutter project under lib/services/

import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;

class ApiService {
  // ── Change this to your backend URL when deployed ──
  static const String baseUrl = 'http://10.0.2.2:3000/api';
  // Note: 10.0.2.2 = localhost when running on Android emulator
  // For real device on same WiFi, use your computer's IP e.g. http://192.168.1.5:3000/api

  // ─────────────────────────────────────────
  // FEATURE 1: ANIMAL REGISTRATION
  // ─────────────────────────────────────────
  static Future<Map<String, dynamic>> registerAnimal({
    required String farmerId,
    required String species,
    required String breed,
    required String gender,
    String? dateOfBirth,
    required List<String> photoUrls,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/animals/register'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'farmerId': farmerId,
        'species': species,
        'breed': breed,
        'gender': gender,
        'dateOfBirth': dateOfBirth,
        'photoUrls': photoUrls,
      }),
    );
    return jsonDecode(response.body);
  }

  // Get animal's full health passport (called when QR scanned)
  static Future<Map<String, dynamic>> getAnimalPassport(String jeevaId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/animals/$jeevaId/passport'),
    );
    return jsonDecode(response.body);
  }

  // Get all animals of a farmer
  static Future<Map<String, dynamic>> getFarmerAnimals(String farmerId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/animals/farmer/$farmerId'),
    );
    return jsonDecode(response.body);
  }

  // ─────────────────────────────────────────
  // FEATURE 2: HEALTH RECORDS
  // ─────────────────────────────────────────
  static Future<Map<String, dynamic>> addHealthRecord({
    required String animalId,
    required String farmerId,
    required String type,        // vaccination / treatment / checkup
    required String description,
    String? medicine,
    String? dosage,
    String? vetName,
    String? nextDueDate,
    bool isVerifiedByVet = false,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/health/add'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'animalId': animalId,
        'farmerId': farmerId,
        'type': type,
        'description': description,
        'medicine': medicine,
        'dosage': dosage,
        'vetName': vetName,
        'nextDueDate': nextDueDate,
        'isVerifiedByVet': isVerifiedByVet,
      }),
    );
    return jsonDecode(response.body);
  }

  // Get health records for animal
  static Future<Map<String, dynamic>> getHealthRecords(String animalId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/health/$animalId'),
    );
    return jsonDecode(response.body);
  }

  // Get reminders for farmer
  static Future<Map<String, dynamic>> getReminders(String farmerId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/health/reminders/$farmerId'),
    );
    return jsonDecode(response.body);
  }

  // ─────────────────────────────────────────
  // FEATURE 3: BREEDING & PREGNANCY
  // ─────────────────────────────────────────
  static Future<Map<String, dynamic>> addBreedingRecord({
    required String animalId,
    required String farmerId,
    required String matingDate,
    bool pregnancyConfirmed = false,
    double? milkYieldLiters,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/breeding/add'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'animalId': animalId,
        'farmerId': farmerId,
        'matingDate': matingDate,
        'pregnancyConfirmed': pregnancyConfirmed,
        'milkYieldLiters': milkYieldLiters,
      }),
    );
    return jsonDecode(response.body);
  }

  static Future<Map<String, dynamic>> logMilkYield({
    required String animalId,
    required String farmerId,
    required double liters,
    String session = 'morning',
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/breeding/milk'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'animalId': animalId,
        'farmerId': farmerId,
        'liters': liters,
        'session': session,
        'date': DateTime.now().toIso8601String(),
      }),
    );
    return jsonDecode(response.body);
  }

  static Future<Map<String, dynamic>> getBreedingHistory(String animalId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/breeding/$animalId'),
    );
    return jsonDecode(response.body);
  }

  // ─────────────────────────────────────────
  // FEATURE 4: OWNERSHIP TRANSFER
  // ─────────────────────────────────────────
  static Future<Map<String, dynamic>> initiateTransfer({
    required String animalId,
    required String fromFarmerId,
    double salePrice = 0,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/transfer/initiate'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'animalId': animalId,
        'fromFarmerId': fromFarmerId,
        'salePrice': salePrice,
      }),
    );
    return jsonDecode(response.body);
  }

  static Future<Map<String, dynamic>> completeTransfer({
    required String transferId,
    required String toFarmerId,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/transfer/complete'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'transferId': transferId,
        'toFarmerId': toFarmerId,
      }),
    );
    return jsonDecode(response.body);
  }
}
