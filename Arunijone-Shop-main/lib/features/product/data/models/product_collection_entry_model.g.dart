// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'product_collection_entry_model.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class ProductCollectionEntryModelAdapter
    extends TypeAdapter<ProductCollectionEntryModel> {
  @override
  final int typeId = 4;

  @override
  ProductCollectionEntryModel read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return ProductCollectionEntryModel(
      slug: fields[0] as String,
      name: fields[1] as String,
      imageUrl: fields[2] as String?,
    );
  }

  @override
  void write(BinaryWriter writer, ProductCollectionEntryModel obj) {
    writer
      ..writeByte(3)
      ..writeByte(0)
      ..write(obj.slug)
      ..writeByte(1)
      ..write(obj.name)
      ..writeByte(2)
      ..write(obj.imageUrl);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ProductCollectionEntryModelAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
