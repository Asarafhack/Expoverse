import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _storage = const FlutterSecureStorage();
  final _emailCtrl = TextEditingController();
  String? _signedInUser;

  @override
  void initState() {
    super.initState();
    _loadSession();
  }

  Future<void> _loadSession() async {
    final user = await _storage.read(key: 'expoverse_user');
    if (mounted) setState(() => _signedInUser = user);
  }

  Future<void> _signIn() async {
    final email = _emailCtrl.text.trim().isEmpty ? 'visitor@futbix.io' : _emailCtrl.text.trim();
    await _storage.write(key: 'expoverse_user', value: email);
    if (mounted) setState(() => _signedInUser = email);
  }

  Future<void> _signOut() async {
    await _storage.delete(key: 'expoverse_user');
    if (mounted) setState(() => _signedInUser = null);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Visitor Profile & Login')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: _signedInUser != null
            ? Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Card(
                    child: ListTile(
                      leading: const CircleAvatar(child: Icon(Icons.person)),
                      title: Text(_signedInUser!),
                      subtitle: const Text('Session synced · Saved routes & booth bookmarks active'),
                    ),
                  ),
                  const SizedBox(height: 16),
                  OutlinedButton.icon(
                    onPressed: _signOut,
                    icon: const Icon(Icons.logout),
                    label: const Text('Sign Out'),
                  ),
                ],
              )
            : Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Sign in to save your booth tour, meeting bookings, and resume mid-session from your exact hall location.',
                    style: TextStyle(color: Colors.white70),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _emailCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Work Email or Phone',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: _signIn,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF06B6D4),
                      foregroundColor: const Color(0xFF020617),
                      padding: const EdgeInsets.symmetric(vertical: 14),
                    ),
                    child: const Text('Sign In / Guest-to-Member', style: TextStyle(fontWeight: FontWeight.bold)),
                  ),
                ],
              ),
      ),
    );
  }
}
