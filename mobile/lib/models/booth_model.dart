class BoothModel {
  const BoothModel({
    required this.id,
    required this.companyName,
    required this.category,
    required this.tier,
    required this.status,
    required this.tagline,
    required this.heightMeters,
    required this.minX,
    required this.minY,
    required this.maxX,
    required this.maxY,
  });

  final String id;
  final String companyName;
  final String category;
  final String tier;
  final String status;
  final String tagline;
  final double heightMeters;
  final double minX;
  final double minY;
  final double maxX;
  final double maxY;

  factory BoothModel.fromJson(Map<String, dynamic> json) {
    final bounds = json['bounds'] as Map<String, dynamic>;
    return BoothModel(
      id: json['id'] as String,
      companyName: json['companyName'] as String,
      category: json['category'] as String,
      tier: json['tier'] as String,
      status: json['status'] as String,
      tagline: json['tagline'] as String,
      heightMeters: (json['heightMeters'] as num).toDouble(),
      minX: (bounds['minX'] as num).toDouble(),
      minY: (bounds['minY'] as num).toDouble(),
      maxX: (bounds['maxX'] as num).toDouble(),
      maxY: (bounds['maxY'] as num).toDouble(),
    );
  }
}
