import logging
from decimal import Decimal

from django.core.mail import send_mail
from django.db import transaction
from django.db.models import F

from cart.services import PRESCRIPTION_MAX_PACKS
from catalog.models import Product

from .models import COURIER_PRICE, FREE_DELIVERY_FROM, Order, OrderItem, OrderStatusLog

logger = logging.getLogger(__name__)


class OrderError(Exception):
    """Нарушение бизнес-правила: покупателю показываем понятное сообщение."""


def delivery_cost_for(delivery, subtotal):
    if delivery != Order.Delivery.COURIER:
        return Decimal(0)
    return Decimal(0) if subtotal >= FREE_DELIVERY_FROM else COURIER_PRICE


def validate_prescription(items, prescription_number):
    """Правило домена: рецептурные препараты — по рецепту и не больше двух упаковок.

    Проверяется на сервере, поэтому прямой запрос к API мимо React получает 400.
    """
    prescribed = [item for item in items if item.product.prescription]
    if not prescribed:
        return
    if not prescription_number.strip():
        raise OrderError("В заказе есть рецептурный препарат — укажите номер рецепта.")
    for item in prescribed:
        if item.quantity > PRESCRIPTION_MAX_PACKS:
            raise OrderError(
                f"«{item.product.name}» отпускается по рецепту: не больше "
                f"{PRESCRIPTION_MAX_PACKS} упаковок в одни руки."
            )


def _send_order_email(order):
    try:
        send_mail(
            f"Заказ №{order.pk} принят",
            f"Здравствуйте! Ваш заказ на сумму {order.total} ₽ принят в работу.",
            None,
            [order.email],
        )
    except OSError:
        # Письмо не должно ломать оформление: заказ уже сохранён
        logger.exception("Не удалось отправить письмо по заказу №%s", order.pk)


@transaction.atomic
def place_order(
    *,
    user,
    cart,
    customer_name,
    phone,
    email,
    delivery,
    address="",
    prescription_number="",
    comment="",
):
    """Оформляет заказ: проверяет правило домена и остатки, списывает их в одной транзакции."""
    items = list(cart.items.select_related("product"))
    if not items:
        raise OrderError("Корзина пуста.")
    if delivery == Order.Delivery.COURIER and not address.strip():
        raise OrderError("Для доставки курьером укажите адрес.")

    validate_prescription(items, prescription_number)

    # Блокируем строки препаратов до конца транзакции; порядок по pk защищает от взаимоблокировок
    products = {
        product.pk: product
        for product in Product.objects.select_for_update()
        .filter(pk__in=[item.product_id for item in items])
        .order_by("pk")
    }
    for item in items:
        product = products[item.product_id]
        if not product.is_active:
            raise OrderError(f"Препарат «{product.name}» снят с продажи.")
        if product.stock < item.quantity:
            raise OrderError(f"«{product.name}»: осталось только {product.stock} шт.")

    subtotal = sum(
        (products[item.product_id].price * item.quantity for item in items),
        Decimal(0),
    )
    delivery_cost = delivery_cost_for(delivery, subtotal)

    order = Order.objects.create(
        user=user,
        customer_name=customer_name,
        phone=phone,
        email=email,
        delivery=delivery,
        address=address,
        prescription_number=prescription_number,
        comment=comment,
        subtotal=subtotal,
        delivery_cost=delivery_cost,
        total=subtotal + delivery_cost,
    )
    OrderItem.objects.bulk_create(
        OrderItem(
            order=order,
            product=products[item.product_id],
            product_name=products[item.product_id].name,
            price=products[item.product_id].price,
            quantity=item.quantity,
            prescription=products[item.product_id].prescription,
        )
        for item in items
    )
    for item in items:
        Product.objects.filter(pk=item.product_id).update(stock=F("stock") - item.quantity)
    OrderStatusLog.objects.create(
        order=order, to_status=order.status, changed_by=user, comment="Заказ оформлен"
    )
    cart.items.all().delete()

    # Письмо уходит только после успешного COMMIT
    transaction.on_commit(lambda: _send_order_email(order))
    logger.info("Оформлен заказ №%s на сумму %s, покупатель %s", order.pk, order.total, user)
    return order


@transaction.atomic
def change_status(order, new_status, *, by, comment=""):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if not order.can_change_to(new_status):
        raise OrderError(
            f"Заказ №{order.pk}: нельзя перейти из «{order.get_status_display()}» "
            f"в «{Order.Status(new_status).label}»."
        )
    if new_status == Order.Status.CANCELLED and not comment.strip():
        raise OrderError("Для отмены заказа укажите причину.")
    if new_status == Order.Status.CANCELLED:
        for item in order.items.all():
            Product.objects.filter(pk=item.product_id).update(stock=F("stock") + item.quantity)

    old_status = order.status
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])
    OrderStatusLog.objects.create(
        order=order,
        from_status=old_status,
        to_status=new_status,
        changed_by=by,
        comment=comment,
    )
    logger.info("Заказ №%s: %s → %s (%s)", order.pk, old_status, new_status, by)
    return order


@transaction.atomic
def cancel_by_customer(order, user):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.user_id != user.pk:
        raise OrderError("Это не ваш заказ.")
    if not order.can_be_cancelled_by_customer:
        raise OrderError("Заказ уже в работе, отменить его может только сотрудник аптеки.")
    return change_status(order, Order.Status.CANCELLED, by=user, comment="Отменён покупателем")
