import io

from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APITestCase

from cart.models import Cart
from catalog.models import Product

User = get_user_model()


class CartApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", stdout=io.StringIO())
        cls.buyer = User.objects.get(username="buyer")
        cls.other = User.objects.create_user("other", password="pass12345")
        cls.paracetamol = Product.objects.get(sku="APT-001")  # без рецепта, остаток 140
        cls.ketoprofen = Product.objects.get(sku="APT-003")  # по рецепту, остаток 24

    def test_anonymous_gets_401(self):
        self.assertEqual(self.client.get("/api/cart/").status_code, 401)

    def test_add_item_and_read_cart(self):
        self.client.force_authenticate(self.buyer)
        response = self.client.post(
            "/api/cart/items/", {"product": self.paracetamol.pk, "quantity": 2}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)
        self.assertEqual(response.data["items"][0]["slug"], "apt-001")
        self.assertFalse(response.data["has_prescription"])

    def test_quantity_is_limited_by_stock(self):
        self.client.force_authenticate(self.buyer)
        response = self.client.post(
            "/api/cart/items/", {"product": self.paracetamol.pk, "quantity": 9999}
        )
        self.assertEqual(response.data["items"][0]["quantity"], self.paracetamol.stock)

    def test_prescription_item_is_limited_to_two_packs(self):
        """Правило домена работает уже в корзине, а не только при оформлении."""
        self.client.force_authenticate(self.buyer)
        response = self.client.post(
            "/api/cart/items/", {"product": self.ketoprofen.pk, "quantity": 10}
        )
        self.assertEqual(response.data["items"][0]["quantity"], 2)
        self.assertTrue(response.data["has_prescription"])

    def test_merge_guest_cart_skips_inactive_and_respects_stock(self):
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.paracetamol.pk, "quantity": 2})
        self.paracetamol.is_active = False
        self.paracetamol.save(update_fields=["is_active"])
        response = self.client.post(
            "/api/cart/merge/",
            {"items": [{"product": self.paracetamol.pk, "quantity": 3}]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)  # снятый с продажи не добавился

    def test_cart_is_private(self):
        Cart.objects.create(user=self.other)
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.paracetamol.pk, "quantity": 1})
        self.assertEqual(Cart.objects.get(user=self.other).items.count(), 0)

    def test_quantity_zero_removes_line(self):
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.paracetamol.pk, "quantity": 1})
        response = self.client.patch(
            f"/api/cart/items/{self.paracetamol.pk}/", {"quantity": 0}, format="json"
        )
        self.assertEqual(response.data["count"], 0)
