from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter

from accounts.permissions import IsStaff
from cart.services import get_cart

from .models import Order
from .serializers import CheckoutSerializer, OrderSerializer, StatusChangeSerializer
from .services import OrderError, cancel_by_customer, change_status, place_order


class OrderViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """Заказы покупателя. Чужой заказ недоступен даже по прямой ссылке — 404."""

    serializer_class = OrderSerializer

    def get_queryset(self):
        # При генерации схемы drf-spectacular вызывает get_queryset без пользователя
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return (
            Order.objects.filter(user=self.request.user)
            .prefetch_related("items", "history__changed_by")
            .order_by("-created_at")
        )

    @extend_schema(request=CheckoutSerializer, responses={201: OrderSerializer})
    def create(self, request):
        checkout = CheckoutSerializer(data=request.data)
        checkout.is_valid(raise_exception=True)
        cart = get_cart(request.user)
        if cart is None or not cart.items.exists():
            raise serializers.ValidationError({"detail": "Корзина пуста."})
        try:
            order = place_order(user=request.user, cart=cart, **checkout.validated_data)
        except OrderError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        return Response(self.get_serializer(order).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=None, responses=OrderSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        try:
            order = cancel_by_customer(self.get_object(), request.user)
        except OrderError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        return Response(self.get_serializer(order).data)


class ManagerOrderViewSet(viewsets.ReadOnlyModelViewSet):
    """Рабочее место: все заказы аптеки с фильтром по статусу (Б7)."""

    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated, IsStaff]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["status"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return Order.objects.prefetch_related("items", "history__changed_by").order_by(
            "-created_at"
        )

    @extend_schema(request=StatusChangeSerializer, responses=OrderSerializer)
    @action(detail=True, methods=["post"], url_path="status")
    def set_status(self, request, pk=None):
        data = StatusChangeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            order = change_status(
                self.get_object(),
                data.validated_data["status"],
                by=request.user,
                comment=data.validated_data.get("comment", ""),
            )
        except OrderError as error:
            raise serializers.ValidationError({"detail": str(error)}) from error
        return Response(self.get_serializer(order).data)


router = SimpleRouter()
router.register("orders", OrderViewSet, basename="order")

manager_router = SimpleRouter()
manager_router.register("orders", ManagerOrderViewSet, basename="manager-order")

urlpatterns = router.urls
manager_urlpatterns = manager_router.urls
