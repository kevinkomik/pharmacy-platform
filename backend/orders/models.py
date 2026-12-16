from decimal import Decimal

from django.conf import settings
from django.db import models

# Бесплатная доставка от этой суммы
FREE_DELIVERY_FROM = Decimal(1500)
COURIER_PRICE = Decimal(300)


class Order(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "Новый"
        CONFIRMED = "confirmed", "Подтверждён"
        ASSEMBLED = "assembled", "Собран"
        DELIVERING = "delivering", "Передан курьеру"
        DONE = "done", "Выдан"
        CANCELLED = "cancelled", "Отменён"

    class Delivery(models.TextChoices):
        PICKUP = "pickup", "Самовывоз из аптеки"
        COURIER = "courier", "Доставка курьером"

    # Автомат статусов описан один раз: и сервер проверяет переходы по нему,
    # и фронтенд строит кнопки по полю allowed_transitions
    TRANSITIONS = {
        Status.NEW: {Status.CONFIRMED, Status.CANCELLED},
        Status.CONFIRMED: {Status.ASSEMBLED, Status.CANCELLED},
        Status.ASSEMBLED: {Status.DELIVERING, Status.DONE, Status.CANCELLED},
        Status.DELIVERING: {Status.DONE, Status.CANCELLED},
        Status.DONE: set(),
        Status.CANCELLED: set(),
    }

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="orders",
        verbose_name="Покупатель",
    )
    status = models.CharField("Статус", max_length=20, choices=Status.choices, default=Status.NEW)
    customer_name = models.CharField("Получатель", max_length=120)
    phone = models.CharField("Телефон", max_length=20)
    email = models.EmailField("Электронная почта")
    delivery = models.CharField(
        "Способ получения",
        max_length=20,
        choices=Delivery.choices,
        default=Delivery.PICKUP,
    )
    address = models.CharField("Адрес доставки", max_length=250, blank=True)
    prescription_number = models.CharField("Номер рецепта", max_length=60, blank=True)
    comment = models.CharField("Комментарий", max_length=500, blank=True)
    subtotal = models.DecimalField("Товары", max_digits=12, decimal_places=2, default=0)
    delivery_cost = models.DecimalField("Доставка", max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField("Итого", max_digits=12, decimal_places=2, default=0)
    created_at = models.DateTimeField("Создан", auto_now_add=True)
    updated_at = models.DateTimeField("Изменён", auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "заказ"
        verbose_name_plural = "заказы"
        indexes = [models.Index(fields=["status", "created_at"], name="order_status_idx")]

    def __str__(self):
        return f"Заказ №{self.pk}"

    def can_change_to(self, new_status) -> bool:
        return new_status in self.TRANSITIONS.get(self.status, set())

    @property
    def can_be_cancelled_by_customer(self) -> bool:
        return self.status in {self.Status.NEW, self.Status.CONFIRMED}


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="order_items"
    )
    product_name = models.CharField("Препарат", max_length=200)
    price = models.DecimalField("Цена", max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField("Количество")
    prescription = models.BooleanField("По рецепту", default=False)

    class Meta:
        verbose_name = "позиция заказа"
        verbose_name_plural = "позиции заказа"

    def __str__(self):
        return f"{self.product_name} × {self.quantity}"

    @property
    def total(self):
        return self.price * self.quantity


class OrderStatusLog(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="history")
    from_status = models.CharField(
        "Из статуса", max_length=20, choices=Order.Status.choices, blank=True
    )
    to_status = models.CharField("В статус", max_length=20, choices=Order.Status.choices)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="+",
        verbose_name="Кто изменил",
    )
    comment = models.CharField("Комментарий", max_length=300, blank=True)
    created_at = models.DateTimeField("Когда", auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        verbose_name = "история статуса"
        verbose_name_plural = "история статусов"

    def __str__(self):
        return f"№{self.order_id}: {self.to_status}"
