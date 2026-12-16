from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .models import Order, OrderItem, OrderStatusLog


class OrderItemSerializer(serializers.ModelSerializer):
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_name",
            "price",
            "quantity",
            "prescription",
            "total",
        ]


class OrderStatusLogSerializer(serializers.ModelSerializer):
    changed_by = serializers.StringRelatedField()
    to_status_display = serializers.CharField(source="get_to_status_display", read_only=True)

    class Meta:
        model = OrderStatusLog
        fields = [
            "id",
            "from_status",
            "to_status",
            "to_status_display",
            "changed_by",
            "comment",
            "created_at",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    history = OrderStatusLogSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    delivery_display = serializers.CharField(source="get_delivery_display", read_only=True)
    allowed_transitions = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "status",
            "status_display",
            "customer_name",
            "phone",
            "email",
            "delivery",
            "delivery_display",
            "address",
            "prescription_number",
            "comment",
            "subtotal",
            "delivery_cost",
            "total",
            "items",
            "history",
            "created_at",
            "allowed_transitions",
            "can_cancel",
        ]
        read_only_fields = fields

    def _user(self):
        request = self.context.get("request")
        return request.user if request else None

    @extend_schema_field(serializers.ListField(child=serializers.ChoiceField(Order.Status.choices)))
    def get_allowed_transitions(self, order):
        """Переходы, разрешённые текущему пользователю.

        Кнопки персонала строятся по этому списку — автомат статусов не дублируется на клиенте.
        """
        user = self._user()
        if user is None or not user.has_perm("orders.change_order"):
            return []
        return sorted(Order.TRANSITIONS[order.status])

    def get_can_cancel(self, order) -> bool:
        user = self._user()
        return user is not None and order.user_id == user.pk and order.can_be_cancelled_by_customer


class CheckoutSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = [
            "customer_name",
            "phone",
            "email",
            "delivery",
            "address",
            "prescription_number",
            "comment",
        ]
        # У поля есть default в модели: без required клиент мог не прислать способ получения
        extra_kwargs = {"delivery": {"required": True}}

    def validate_phone(self, value):
        digits = "".join(ch for ch in value if ch.isdigit())
        if not (
            (len(digits) == 11 and digits[0] in "78") or (len(digits) == 10 and digits[0] == "9")
        ):
            raise serializers.ValidationError(
                "Введите российский номер, например +7 913 123-45-67."
            )
        return value


class StatusChangeSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
    comment = serializers.CharField(max_length=300, required=False, allow_blank=True)
