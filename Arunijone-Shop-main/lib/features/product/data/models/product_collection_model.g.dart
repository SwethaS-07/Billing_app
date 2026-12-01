// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'product_collection_model.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class ProductCollectionModelAdapter
    extends TypeAdapter<ProductCollectionModel> {
  @override
  final int typeId = 3;

  @override
  ProductCollectionModel read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return ProductCollectionModel(
      slug: fields[0] as String,
      name: fields[1] as String,
      tagline: fields[2] as String?,
      imageUrl: fields[3] as String?,
      subcategories: fields[4] == null
          ? []
          : (fields[4] as List).cast<ProductCollectionEntryModel>(),
      brands: fields[5] == null
          ? []
          : (fields[5] as List).cast<ProductCollectionEntryModel>(),
    );
  }

  @override
  void write(BinaryWriter writer, ProductCollectionModel obj) {
    writer
      ..writeByte(6)
      ..writeByte(0)
      ..write(obj.slug)
      ..writeByte(1)
      ..write(obj.name)
      ..writeByte(2)
      ..write(obj.tagline)
      ..writeByte(3)
      ..write(obj.imageUrl)
      ..writeByte(4)
      ..write(obj.subcategories)
      ..writeByte(5)
      ..write(obj.brands);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ProductCollectionModelAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
