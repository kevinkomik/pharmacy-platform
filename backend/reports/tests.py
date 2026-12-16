"""Тесты модуля М4: отчёты доступны только персоналу и считают верно."""

import io

from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APITestCase

from catalog.models import Product

User = get_user_model()

CHECKOUT = {
    "customer_name": "Анна Смирнова",
    "phone": "+7 913 123-45-67",
    "email": "anna@example.com",
    "delivery": "pickup",
}


class ReportApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", stdout=io.StringIO())
        cls.buyer = User.objects.get(username="buyer")
        cls.staff = User.objects.get(username="staff")
        cls.product = Product.objects.get(sku="APT-001")

    def make_order(self, quantity=2):
        self.client.force_authenticate(self.buyer)
        self.client.post("/api/cart/items/", {"product": self.product.pk, "quantity": quantity})
        return self.client.post("/api/orders/", CHECKOUT, format="json")

    def test_anonymous_gets_401(self):
        self.assertEqual(self.client.get("/api/manager/reports/summary/").status_code, 401)

    def test_buyer_gets_403(self):
        """Правило модуля: отчёты — только персоналу."""
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get("/api/manager/reports/summary/").status_code, 403)

    def test_staff_gets_summary_with_all_sections(self):
        self.make_order(2)
        self.client.force_authenticate(self.staff)
        response = self.client.get("/api/manager/reports/summary/")
        self.assertEqual(response.status_code, 200)
        for key in (
            "date_from",
            "date_to",
            "orders_total",
            "revenue_total",
            "average_order",
            "revenue_by_day",
            "orders_by_status",
            "top_products",
        ):
            self.assertIn(key, response.data)
        self.assertEqual(response.data["orders_total"], 1)
        self.assertEqual(len(response.data["revenue_by_day"]), 1)
        self.assertEqual(response.data["top_products"][0]["product_name"], "Парацетамол")

    def test_period_filter_excludes_orders(self):
        self.make_order(1)
        self.client.force_authenticate(self.staff)
        response = self.client.get(
            "/api/manager/reports/summary/",
            {"date_from": "2000-01-01", "date_to": "2000-01-31"},
        )
        self.assertEqual(response.data["orders_total"], 0)
        self.assertEqual(response.data["top_products"], [])

    def test_csv_export_has_bom_and_rows(self):
        self.make_order(3)
        self.client.force_authenticate(self.staff)
        response = self.client.get("/api/manager/reports/orders.csv")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response["Content-Type"])
        self.assertIn("attachment", response["Content-Disposition"])
        body = response.content.decode("utf-8")
        self.assertTrue(body.startswith("\ufeff"))
        self.assertIn("Анна Смирнова", body)

    def test_csv_for_buyer_is_forbidden(self):
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get("/api/manager/reports/orders.csv").status_code, 403)
