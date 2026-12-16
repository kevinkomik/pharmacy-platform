from django.contrib import admin

from .models import Order, OrderItem, OrderStatusLog


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("product", "product_name", "price", "quantity", "prescription")


class OrderStatusLogInline(admin.TabularInline):
    model = OrderStatusLog
    extra = 0
    readonly_fields = (
        "from_status",
        "to_status",
        "changed_by",
        "comment",
        "created_at",
    )


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("pk", "status", "customer_name", "delivery", "total", "created_at")
    list_filter = ("status", "delivery", "created_at")
    search_fields = ("customer_name", "phone", "email")
    readonly_fields = ("subtotal", "delivery_cost", "total", "created_at", "updated_at")
    inlines = [OrderItemInline, OrderStatusLogInline]
