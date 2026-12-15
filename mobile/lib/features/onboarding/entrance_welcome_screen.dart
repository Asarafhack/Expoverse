import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';

class EntranceWelcomeScreen extends StatefulWidget {
  const EntranceWelcomeScreen({super.key});

  @override
  State<EntranceWelcomeScreen> createState() => _EntranceWelcomeScreenState();
}

class _EntranceWelcomeScreenState extends State<EntranceWelcomeScreen> {
  bool _requesting = false;

  Future<void> _enableLocationAndEnter() async {
    setState(() => _requesting = true);
    try {
      final perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        await Geolocator.requestPermission();
      }
    } catch (_) {
      // Proceed even on desktop/emulator without GPS hardware
    } finally {
      if (mounted) {
        setState(() => _requesting = false);
        context.go('/app');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0A192F),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Spacer(),
              // Architectural Main Entrance Archway Card
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF0F172A), Color(0xFF1E293B)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFF06B6D4), width: 1.5),
                ),
                child: Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFF10B981).withValues(alpha: 0.18),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: const Color(0xFF10B981)),
                      ),
                      child: const Text(
                        'Day 1 · Open Now · 09:00 AM – 06:00 PM',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: Color(0xFF34D399),
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    const Icon(Icons.account_balance, size: 68, color: Color(0xFF06B6D4)),
                    const SizedBox(height: 14),
                    const Text(
                      'WELCOME TO\nFUT-BIX EXPO 2026',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1.2,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Main Entrance Archway · Hall A (100m × 60m)\n36 Exhibitors · 4 Sponsor Pavilions',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, color: Colors.white70, height: 1.4),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              ElevatedButton.icon(
                onPressed: _requesting ? null : _enableLocationAndEnter,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF06B6D4),
                  foregroundColor: const Color(0xFF020617),
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
                icon: const Icon(Icons.my_location),
                label: Text(
                  _requesting ? 'Locking Entrance Position...' : 'Enable Location & Enter Hall',
                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                ),
              ),
              const SizedBox(height: 10),
              TextButton(
                onPressed: () => context.go('/app'),
                child: const Text(
                  'Continue in Demo Walk Mode',
                  style: TextStyle(color: Color(0xFF94A3B8)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
