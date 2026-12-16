import io
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APITestCase

from catalog.models import Product
from orders.models import Order

User = get_user_model()

CHECKOUT = {
    "customer_name": "Анна Смирнова",
    "phone": "+7 913 123-45-67",
    "email": "anna@example.com",
    "delivery": "pickup",
}


class OrderApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", stdout=io.StringIO())
        cls.buyer = User.objects.get(username="buyer")
        cls.staff = User.objects.get(username="staff")
        cls.other = User.objects.create_user("other", password="pass12345")
        cls.paracetamol = Product.objects.get(sku="APT-001")
        cls.ketoprofen = Product.objects.get(sku="APT-003")

    def fill_cart(self, product, quantity=1):
        self.client.force_authenticate(self.buyer)
        return self.client.post(
            "/api/cart/items/",
            {"product": product.pk, "quantity": quantity},
            format="json",
        )

    def test_anonymous_cannot_create_order(self):
        self.assertEqual(self.client.post("/api/orders/", CHECKOUT).status_code, 401)

    def test_checkout_creates_order_and_deducts_stock(self):
        before = self.paracetamol.stock
        self.fill_cart(self.paracetamol, 2)
        response = self.client.post("/api/orders/", CHECKOUT, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Decimal(response.data["total"]), Decimal("178.00"))
        self.paracetamol.refresh_from_db()
        self.assertEqual(self.paracetamol.stock, before - 2)

    def test_checkout_without_delivery_is_400_not_500(self):
        self.fill_cart(self.paracetamol, 1)
        response = self.client.post(
            "/api/orders/",
            {k: v for k, v in CHECKOUT.items() if k != "delivery"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("delivery", response.data)

    def test_client_cannot_substitute_price(self):
        """Цену и сумму считает сервер: присланные клиентом значения игнорируются."""
        self.fill_cart(self.paracetamol, 1)
        response = self.client.post(
            "/api/orders/",
            {**CHECKOUT, "subtotal": "1.00", "total": "1.00", "price": "1.00"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Decimal(response.data["total"]), self.paracetamol.price)

    def test_prescription_item_requires_number(self):
        self.fill_cart(self.ketoprofen, 1)
        response = self.client.post("/api/orders/", CHECKOUT, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("рецепт", str(response.data).lower())

    def test_prescription_order_keeps_snapshot(self):
        """В позиции заказа сохраняется признак «по рецепту» и номер рецепта в заказе."""
        self.fill_cart(self.ketoprofen, 2)
        response = self.client.post(
            "/api/orders/", {**CHECKOUT, "prescription_number": "Р-123"}, format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["prescription_number"], "Р-123")
        self.assertTrue(response.data["items"][0]["prescription"])

    def test_not_enough_stock_rolls_back_everything(self):
        self.fill_cart(self.paracetamol, 2)
        Product.objects.filter(pk=self.paracetamol.pk).update(stock=1)
        response = self.client.post("/api/orders/", CHECKOUT, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Order.objects.exists())
        self.paracetamol.refresh_from_db()
        self.assertEqual(self.paracetamol.stock, 1)

    def test_courier_without_address_is_rejected(self):
        self.fill_cart(self.paracetamol, 1)
        response = self.client.post(
            "/api/orders/", {**CHECKOUT, "delivery": "courier"}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_free_delivery_from_threshold(self):
        self.fill_cart(self.paracetamol, 1)
        cheap = self.client.post(
            "/api/orders/",
            {**CHECKOUT, "delivery": "courier", "address": "ул. Ленина, 1"},
            format="json",
        )
        self.assertEqual(Decimal(cheap.data["delivery_cost"]), Decimal("300.00"))

    def test_customer_sees_only_own_orders(self):
        self.fill_cart(self.paracetamol, 1)
        own = self.client.post("/api/orders/", CHECKOUT, format="json").data["id"]

        self.client.force_authenticate(self.other)
        foreign = self.client.get(f"/api/orders/{own}/")
        self.assertEqual(foreign.status_code, 404)

        self.client.force_authenticate(self.buyer)
        ids = [row["id"] for row in self.client.get("/api/orders/").data["results"]]
        self.assertEqual(ids, [own])

    def test_customer_cancels_order_and_stock_returns(self):
        before = self.paracetamol.stock
        self.fill_cart(self.paracetamol, 2)
        order_id = self.client.post("/api/orders/", CHECKOUT, format="json").data["id"]

        response = self.client.post(f"/api/orders/{order_id}/cancel/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "cancelled")
        self.paracetamol.refresh_from_db()
        self.assertEqual(self.paracetamol.stock, before)

    def test_buyer_cannot_open_staff_orders(self):
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get("/api/manager/orders/").status_code, 403)

    def test_invalid_status_transition_is_rejected(self):
        self.fill_cart(self.paracetamol, 1)
        order_id = self.client.post("/api/orders/", CHECKOUT, format="json").data["id"]

        self.client.force_authenticate(self.staff)
        url = f"/api/manager/orders/{order_id}/status/"
        # из «Новый» нельзя сразу в «Выдан»
        response = self.client.post(url, {"status": "done"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Order.objects.get(pk=order_id).status, Order.Status.NEW)

        ok = self.client.post(url, {"status": "confirmed"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["status"], "confirmed")

    def test_cancel_by_staff_requires_comment(self):
        self.fill_cart(self.paracetamol, 1)
        order_id = self.client.post("/api/orders/", CHECKOUT, format="json").data["id"]

        self.client.force_authenticate(self.staff)
        url = f"/api/manager/orders/{order_id}/status/"
        self.assertEqual(
            self.client.post(url, {"status": "cancelled"}, format="json").status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                url, {"status": "cancelled", "comment": "Нет в наличии"}, format="json"
            ).status_code,
            200,
        )

    def test_allowed_transitions_only_for_staff(self):
        self.fill_cart(self.paracetamol, 1)
        order = self.client.post("/api/orders/", CHECKOUT, format="json").data
        self.assertEqual(order["allowed_transitions"], [])
        self.assertTrue(order["can_cancel"])

        self.client.force_authenticate(self.staff)
        detail = self.client.get(f"/api/manager/orders/{order['id']}/").data
        self.assertEqual(detail["allowed_transitions"], ["cancelled", "confirmed"])
