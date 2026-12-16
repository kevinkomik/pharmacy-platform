from django.core.exceptions import ValidationError
from django.db import transaction

from catalog.models import Product

from .models import Cart, CartItem

# Правило домена: рецептурные препараты отпускаются не больше двух упаковок в одни руки
PRESCRIPTION_MAX_PACKS = 2


def get_cart(user, create=False):
    if create:
        return Cart.objects.get_or_create(user=user)[0]
    return Cart.objects.filter(user=user).first()


def set_quantity(cart, product, quantity):
    """Ставит количество препарата, но не больше остатка и лимита для рецептурных."""
    if not product.is_active:
        raise ValidationError("Препарат снят с продажи.")
    limit = min(product.stock, PRESCRIPTION_MAX_PACKS if product.prescription else product.stock)
    quantity = min(quantity, limit)
    if quantity <= 0:
        CartItem.objects.filter(cart=cart, product=product).delete()
        return 0
    CartItem.objects.update_or_create(cart=cart, product=product, defaults={"quantity": quantity})
    cart.save(update_fields=["updated_at"])
    return quantity


def add_to_cart(cart, product, quantity=1):
    current = cart.items.filter(product=product).values_list("quantity", flat=True).first() or 0
    return set_quantity(cart, product, current + quantity)


@transaction.atomic
def merge_lines(cart, lines):
    """Переносит гостевую корзину из браузера. Снятые с продажи препараты пропускаются."""
    products = Product.objects.active().in_bulk(
        [line["product"] for line in lines if line.get("product")]
    )
    for line in lines:
        product = products.get(line["product"])
        if product is not None:
            add_to_cart(cart, product, line["quantity"])
    return cart
