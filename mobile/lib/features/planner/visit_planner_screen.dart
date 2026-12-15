import 'package:flutter/material.dart';

class VisitPlannerScreen extends StatefulWidget {
  const VisitPlannerScreen({super.key, required this.onStartTour});

  final void Function(List<String> boothIds) onStartTour;

  @override
  State<VisitPlannerScreen> createState() => _VisitPlannerScreenState();
}

class _VisitPlannerScreenState extends State<VisitPlannerScreen> {
  String _selectedDay = 'Day 1';
  TimeOfDay _arrivalTime = const TimeOfDay(hour: 10, minute: 0);
  int _minutesPerBooth = 15;
  bool _includeCafeBreak = true;

  final List<Map<String, String>> _candidates = [
    {'id': 'A-01', 'name': 'NeuroGrid Robotics'},
    {'id': 'A-04', 'name': 'VaultZero Security'},
    {'id': 'S-01', 'name': 'Fut-Bix Core AI'},
    {'id': 'S-02', 'name': 'Aegis Cloud Global'},
    {'id': 'S-03', 'name': 'Meridian FinTech'},
    {'id': 'D-05', 'name': 'KubeGuard'},
  ];
  final Set<String> _selectedIds = {'A-01', 'S-01', 'S-02'};

  List<String> _buildSchedulePreview() {
    final items = <String>[];
    var totalMinutes = _arrivalTime.hour * 60 + _arrivalTime.minute;

    String fmt(int mins) {
      final h = (mins ~/ 60) % 24;
      final m = mins % 60;
      final suffix = h >= 12 ? 'PM' : 'AM';
      final h12 = h == 0 ? 12 : (h > 12 ? h - 12 : h);
      return '${h12.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')} $suffix';
    }

    for (final id in _selectedIds) {
      final name = _candidates.firstWhere((c) => c['id'] == id)['name'];
      items.add('${fmt(totalMinutes)} · Booth $id ($name)');
      totalMinutes += _minutesPerBooth + 3; // +3 min A* walk buffer
    }
    if (_includeCafeBreak) {
      items.add('${fmt(totalMinutes)} · ☕ Break at Food Court & Café (10, 54)');
    }
    return items;
  }

  @override
  Widget build(BuildContext context) {
    final schedule = _buildSchedulePreview();

    return Scaffold(
      appBar: AppBar(title: const Text('Plan My Visit')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Wrap(
            spacing: 8,
            children: ['Day 1', 'Day 2', 'Day 3'].map((d) {
              return ChoiceChip(
                label: Text(d),
                selected: _selectedDay == d,
                onSelected: (_) => setState(() => _selectedDay = d),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await showTimePicker(context: context, initialTime: _arrivalTime);
                    if (picked != null) setState(() => _arrivalTime = picked);
                  },
                  icon: const Icon(Icons.schedule),
                  label: Text('Arrive: ${_arrivalTime.format(context)}'),
                ),
              ),
              const SizedBox(width: 8),
              DropdownButton<int>(
                value: _minutesPerBooth,
                items: const [
                  DropdownMenuItem(value: 10, child: Text('10m / booth')),
                  DropdownMenuItem(value: 15, child: Text('15m / booth')),
                  DropdownMenuItem(value: 30, child: Text('30m / booth')),
                ],
                onChanged: (v) {
                  if (v != null) setState(() => _minutesPerBooth = v);
                },
              ),
            ],
          ),
          SwitchListTile(
            title: const Text('Include Café & Lunch Break'),
            value: _includeCafeBreak,
            onChanged: (v) => setState(() => _includeCafeBreak = v),
          ),
          const Divider(),
          const Text('Select Booths to Visit', style: TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: _candidates.map((c) {
              final id = c['id']!;
              final selected = _selectedIds.contains(id);
              return FilterChip(
                label: Text('$id · ${c['name']}'),
                selected: selected,
                onSelected: (val) {
                  setState(() {
                    if (val) {
                      _selectedIds.add(id);
                    } else {
                      _selectedIds.remove(id);
                    }
                  });
                },
              );
            }).toList(),
          ),
          const Divider(height: 28),
          Text('$_selectedDay Optimized Itinerary', style: const TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          ...schedule.map(
            (line) => Card(
              child: ListTile(
                dense: true,
                leading: const Icon(Icons.route, color: Color(0xFF06B6D4)),
                title: Text(line, style: const TextStyle(fontSize: 13)),
              ),
            ),
          ),
          const SizedBox(height: 16),
          ElevatedButton.icon(
            onPressed: _selectedIds.isEmpty
                ? null
                : () => widget.onStartTour(_selectedIds.toList()),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF06B6D4),
              foregroundColor: const Color(0xFF020617),
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            icon: const Icon(Icons.navigation),
            label: const Text('Start Guided Tour Now', style: TextStyle(fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }
}
