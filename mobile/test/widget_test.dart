import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:expoverse_mobile/main.dart';

void main() {
  testWidgets('ExpoVerseApp renders splash screen', (WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: ExpoVerseApp()));
    expect(find.text('EXPOVERSE'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
  });
}
