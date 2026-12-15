import 'package:flutter/material.dart';
import '../../data/futbix_demo.dart';

class ExhibitorDirectoryScreen extends StatefulWidget {
  const ExhibitorDirectoryScreen({super.key, this.onSelectBooth});

  final void Function(DemoBooth booth)? onSelectBooth;

  @override
  State<ExhibitorDirectoryScreen> createState() => _ExhibitorDirectoryScreenState();
}

class _ExhibitorDirectoryScreenState extends State<ExhibitorDirectoryScreen> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final list = FutBixDemo.booths.where((b) {
      if (_query.trim().isEmpty) return true;
      final q = _query.toLowerCase();
      return b.companyName.toLowerCase().contains(q) ||
          b.id.toLowerCase().contains(q) ||
          b.category.toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      appBar: AppBar(title: Text('Exhibitor Directory (${list.length})')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              decoration: const InputDecoration(
                hintText: 'Search 36 exhibitors by name, booth ID, or category...',
                prefixIcon: Icon(Icons.search),
                border: OutlineInputBorder(),
              ),
              onChanged: (v) => setState(() => _query = v),
            ),
          ),
          Expanded(
            child: ListView.separated(
              itemCount: list.length,
              separatorBuilder: (_, __) => const Divider(height: 1),
              itemBuilder: (context, i) {
                final b = list[i];
                return ListTile(
                  leading: CircleAvatar(
                    backgroundColor: b.color,
                    child: Text(
                      b.id,
                      style: const TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF020617),
                      ),
                    ),
                  ),
                  title: Text(b.companyName, style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('${b.category} · ${b.tagline}', maxLines: 1, overflow: TextOverflow.ellipsis),
                  trailing: const Icon(Icons.navigation_outlined, color: Color(0xFF22D3EE)),
                  onTap: () => widget.onSelectBooth?.call(b),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
