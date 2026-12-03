// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'product_model.dart';

// **************************************************************************
// TypeAdapterGenerator
// **************************************************************************

class ProductModelAdapter extends TypeAdapter<ProductModel> {
  @override
  final int typeId = 0;

  @override
  ProductModel read(BinaryReader reader) {
    final numOfFields = reader.readByte();
    final fields = <int, dynamic>{
      for (int i = 0; i < numOfFields; i++) reader.readByte(): reader.read(),
    };
    return ProductModel(
      id: fields[0] as String,
      name: fields[1] as String,
      barcode: fields[2] as String?,
      slug: fields[6] as String?,
      sku: fields[7] as String?,
      collectionSlug: fields[8] as String?,
      subcategorySlug: fields[11] as String?,
      brandSlug: fields[12] as String?,
      price: fields[3] as double,
      stock: fields[4] as int,
      imageUrl: fields[5] as String?,
      inStock: fields[9] as bool?,
      isVisible: fields[13] as bool?,
      isBackendManaged: fields[10] == null ? false : fields[10] as bool,
    );
  }

  @override
  void write(BinaryWriter writer, ProductModel obj) {
    writer
      ..writeByte(14)
      ..writeByte(0)
      ..write(obj.id)
      ..writeByte(1)
      ..write(obj.name)
      ..writeByte(2)
      ..write(obj.barcode)
      ..writeByte(3)
      ..write(obj.price)
      ..writeByte(4)
      ..write(obj.stock)
      ..writeByte(5)
      ..write(obj.imageUrl)
      ..writeByte(6)
      ..write(obj.slug)
      ..writeByte(7)
      ..write(obj.sku)
      ..writeByte(8)
      ..write(obj.collectionSlug)
      ..writeByte(9)
      ..write(obj.inStock)
      ..writeByte(10)
      ..write(obj.isBackendManaged)
      ..writeByte(11)
      ..write(obj.subcategorySlug)
      ..writeByte(12)
      ..write(obj.brandSlug)
      ..writeByte(13)
      ..write(obj.isVisible);
  }

  @override
  int get hashCode => typeId.hashCode;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ProductModelAdapter &&
          runtimeType == other.runtimeType &&
          typeId == other.typeId;
}
