import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'features/auth/auth_screen.dart';
import 'features/exhibitors/exhibitor_directory_screen.dart';
import 'features/map_twin/map_twin_screen.dart';
import 'features/onboarding/entrance_welcome_screen.dart';
import 'features/onboarding/splash_screen.dart';
import 'features/planner/visit_planner_screen.dart';
import 'features/qr_scanner/qr_scanner_screen.dart';

void main() {
  runApp(const ProviderScope(child: ExpoVerseApp()));
}

final _router = GoRouter(
  initialLocation: '/splash',
  routes: [
    GoRoute(path: '/splash', builder: (_, __) => const SplashScreen()),
    GoRoute(path: '/welcome', builder: (_, __) => const EntranceWelcomeScreen()),
    GoRoute(path: '/app', builder: (_, __) => const MainShell()),
    GoRoute(path: '/scan', builder: (_, __) => const QrScannerScreen()),
  ],
);

class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _tab = 0;
  List<String>? _tourBoothIds;

  @override
  Widget build(BuildContext context) {
    final pages = [
      MapTwinScreen(initialTourBoothIds: _tourBoothIds),
      VisitPlannerScreen(
        onStartTour: (ids) => setState(() {
          _tourBoothIds = ids;
          _tab = 0;
        }),
      ),
      ExhibitorDirectoryScreen(
        onSelectBooth: (booth) => setState(() {
          _tourBoothIds = [booth.id];
          _tab = 0;
        }),
      ),
      const AuthScreen(),
    ];

    return Scaffold(
      body: pages[_tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.map_outlined), label: 'Map'),
          NavigationDestination(icon: Icon(Icons.event_note), label: 'Plan Visit'),
          NavigationDestination(icon: Icon(Icons.storefront_outlined), label: 'Directory'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
        ],
      ),
    );
  }
}

class ExpoVerseApp extends StatelessWidget {
  const ExpoVerseApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'ExpoVerse',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF020617),
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF06B6D4),
          brightness: Brightness.dark,
        ),
        useMaterial3: true,
      ),
      routerConfig: _router,
    );
  }
}
