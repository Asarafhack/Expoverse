import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../shared/expoverse_logo.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _scale;
  late final Animation<double> _rotateY;
  late final Animation<double> _fade;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2400),
    );

    final curved = CurvedAnimation(parent: _controller, curve: Curves.easeInOutCubic);

    // Zoom-In (0.55 -> 1.15) -> Zoom-Out (1.15 -> 1.0)
    _scale = TweenSequence<double>([
      TweenSequenceItem(tween: Tween(begin: 0.55, end: 1.15), weight: 55),
      TweenSequenceItem(tween: Tween(begin: 1.15, end: 1.0), weight: 45),
    ]).animate(curved);

    // Smooth 18-degree 3D Y-axis rotation and settle
    _rotateY = TweenSequence<double>([
      TweenSequenceItem(tween: Tween(begin: -18 * math.pi / 180, end: 18 * math.pi / 180), weight: 60),
      TweenSequenceItem(tween: Tween(begin: 18 * math.pi / 180, end: 0.0), weight: 40),
    ]).animate(curved);

    _fade = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.15, 0.75, curve: Curves.easeOut),
    );

    _controller.forward().whenComplete(() {
      if (mounted) context.go('/welcome');
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0A192F),
      body: Container(
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0, -0.15),
            radius: 0.95,
            colors: [Color(0xFF0F294A), Color(0xFF0A192F)],
          ),
        ),
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                AnimatedBuilder(
                  animation: _controller,
                  builder: (context, child) {
                    return Transform.scale(
                      scale: _scale.value,
                      child: Transform(
                        alignment: Alignment.center,
                        transform: Matrix4.identity()
                          ..setEntry(3, 2, 0.0015)
                          ..rotateY(_rotateY.value),
                        child: child,
                      ),
                    );
                  },
                  child: const ExpoVerseLogoWidget(size: 120),
                ),
                const SizedBox(height: 26),
                FadeTransition(
                  opacity: _fade,
                  child: const Column(
                    children: [
                      Text(
                        'EXPOVERSE',
                        style: TextStyle(
                          fontSize: 28,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 3.5,
                          color: Colors.white,
                        ),
                      ),
                      SizedBox(height: 6),
                      Text(
                        'Intelligent Exhibition Digital Twin',
                        style: TextStyle(fontSize: 13, color: Color(0xFF38BDF8)),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 30),
                AnimatedBuilder(
                  animation: _controller,
                  builder: (_, __) => ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: LinearProgressIndicator(
                      value: _controller.value,
                      minHeight: 5,
                      backgroundColor: const Color(0xFF1E293B),
                      valueColor: const AlwaysStoppedAnimation(Color(0xFF06B6D4)),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
