import 'package:flutter/material.dart';

class ExpoVerseLogoWidget extends StatelessWidget {
  const ExpoVerseLogoWidget({super.key, this.size = 96});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(size * 0.22),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF06B6D4).withValues(alpha: 0.35),
            blurRadius: 24,
            spreadRadius: 2,
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(size * 0.22),
        child: Image.asset(
          'assets/logo/expoverse_logo.png',
          width: size,
          height: size,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => CustomPaint(
            painter: _ExpoVerseLogoPainter(),
          ),
        ),
      ),
    );
  }
}

class _ExpoVerseLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final bgRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(0, 0, w, h),
      Radius.circular(w * 0.22),
    );
    canvas.drawRRect(bgRect, Paint()..color = const Color(0xFF0A192F));

    final roofPaint = Paint()
      ..shader = const LinearGradient(
        colors: [Color(0xFF06B6D4), Color(0xFF2563EB)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ).createShader(Rect.fromLTWH(0, 0, w, h));

    final pavilionPath = Path()
      ..moveTo(w * 0.50, h * 0.16)
      ..lineTo(w * 0.82, h * 0.34)
      ..lineTo(w * 0.50, h * 0.52)
      ..lineTo(w * 0.18, h * 0.34)
      ..close();
    canvas.drawPath(pavilionPath, roofPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
