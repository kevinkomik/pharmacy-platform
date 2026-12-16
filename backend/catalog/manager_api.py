"""Рабочее место персонала: каталог препаратов с загрузкой фото (Б7, Ф8)."""

from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema
from rest_framework import filters, parsers, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsStaff

from .models import Product
from .serializers import ProductSerializer, ProductWriteSerializer, StockSerializer


class ManagerProductViewSet(viewsets.ModelViewSet):
    """Создание и правка препаратов. Фото приходит как multipart, не JSON."""

    queryset = Product.objects.select_related("category__parent", "manufacturer")
    permission_classes = [permissions.IsAuthenticated, IsStaff]
    lookup_field = "slug"
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_fields = ["is_active", "prescription", "form", "category"]
    search_fields = ["name", "sku", "active_substance"]
    ordering_fields = ["name", "price", "stock", "created_at"]
    ordering = ["name"]

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return ProductWriteSerializer
        return ProductSerializer

    def get_parsers(self):
        # get_parsers вызывается до того, как ViewSet проставит self.action
        if getattr(self, "action", None) in {"create", "update", "partial_update"}:
            return [
                parsers.MultiPartParser(),
                parsers.FormParser(),
                parsers.JSONParser(),
            ]
        return super().get_parsers()

    def _response(self, product):
        return Response(ProductSerializer(product, context=self.get_serializer_context()).data)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(
            ProductSerializer(product, context=self.get_serializer_context()).data,
            status=201,
        )

    def update(self, request, *args, **kwargs):
        product = self.get_object()
        serializer = self.get_serializer(
            product, data=request.data, partial=kwargs.pop("partial", False)
        )
        serializer.is_valid(raise_exception=True)
        return self._response(serializer.save())

    @extend_schema(request=StockSerializer, responses=ProductSerializer)
    @action(detail=True, methods=["post"], url_path="stock")
    def set_stock(self, request, slug=None):
        """Пополнение остатка препарата."""
        product = self.get_object()
        serializer = StockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product.stock = serializer.validated_data["stock"]
        product.save(update_fields=["stock", "updated_at"])
        return self._response(product)
