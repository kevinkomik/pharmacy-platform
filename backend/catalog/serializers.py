from rest_framework import serializers

from .models import Category, Manufacturer, Product


class CategorySerializer(serializers.ModelSerializer):
    # allow_null: у раздела верхнего уровня родителя нет, схема должна говорить string | null
    parent = serializers.SlugRelatedField(slug_field="slug", read_only=True, allow_null=True)

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "parent"]


class ManufacturerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Manufacturer
        fields = ["id", "name", "country"]


class ProductSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    manufacturer = ManufacturerSerializer(read_only=True)
    form_display = serializers.CharField(source="get_form_display", read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "sku",
            "category",
            "manufacturer",
            "active_substance",
            "form",
            "form_display",
            "dosage",
            "description",
            "price",
            "old_price",
            "discount_percent",
            "stock",
            "in_stock",
            "prescription",
            "image",
            "created_at",
        ]


class StockSerializer(serializers.Serializer):
    """Тело запроса на пополнение остатка: только число, а не весь препарат."""

    stock = serializers.IntegerField(min_value=0, label="Новый остаток")


class ProductWriteSerializer(serializers.ModelSerializer):
    """Создание и правка препарата персоналом; фото приходит как multipart."""

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "sku",
            "category",
            "manufacturer",
            "active_substance",
            "form",
            "dosage",
            "description",
            "price",
            "old_price",
            "stock",
            "prescription",
            "is_active",
            "image",
        ]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("Цена должна быть больше нуля.")
        return value

    def validate(self, attrs):
        old_price = attrs.get("old_price", getattr(self.instance, "old_price", None))
        price = attrs.get("price", getattr(self.instance, "price", None))
        if old_price is not None and price is not None and old_price <= price:
            raise serializers.ValidationError(
                {"old_price": "Цена до скидки должна быть больше текущей цены."}
            )
        return attrs
