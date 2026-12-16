import io
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from PIL import Image
from rest_framework.test import APITestCase

from catalog.models import Category, Manufacturer, Product

User = get_user_model()


class CatalogApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", stdout=io.StringIO())
        # seed_demo уже создал демонстрационных пользователей и добавил staff в группу
        cls.buyer = User.objects.get(username="buyer")
        cls.staff = User.objects.get(username="staff")
        cls.paracetamol = Product.objects.get(sku="APT-001")
        cls.ketoprofen = Product.objects.get(sku="APT-003")

    def test_anonymous_can_browse_catalog(self):
        response = self.client.get("/api/catalog/products/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("results", response.data)
        self.assertGreater(response.data["count"], 20)

    def test_inactive_products_are_hidden(self):
        self.paracetamol.is_active = False
        self.paracetamol.save(update_fields=["is_active"])
        slugs = [p["slug"] for p in self.client.get("/api/catalog/products/").data["results"]]
        self.assertNotIn("apt-001", slugs)

    def test_filter_by_category(self):
        response = self.client.get("/api/catalog/products/", {"category": "painkillers"})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            all(p["category"]["slug"] == "painkillers" for p in response.data["results"])
        )

    def test_filter_by_domain_attribute_form(self):
        response = self.client.get("/api/catalog/products/", {"form": "solution"})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(all(p["form"] == "solution" for p in response.data["results"]))

    def test_filter_by_prescription(self):
        response = self.client.get("/api/catalog/products/", {"prescription": "true"})
        self.assertTrue(all(p["prescription"] for p in response.data["results"]))

    def test_search_is_case_insensitive_with_cyrillic(self):
        lower = self.client.get("/api/catalog/products/", {"q": "парацетамол"}).data["count"]
        upper = self.client.get("/api/catalog/products/", {"q": "ПАРАЦЕТАМОЛ"}).data["count"]
        self.assertGreater(lower, 0)
        self.assertEqual(lower, upper)

    def test_search_by_active_substance(self):
        response = self.client.get("/api/catalog/products/", {"q": "ибупрофен"})
        self.assertGreaterEqual(response.data["count"], 1)

    def test_two_sorting_options(self):
        cheap = self.client.get("/api/catalog/products/", {"ordering": "price"}).data["results"]
        expensive = self.client.get("/api/catalog/products/", {"ordering": "-price"}).data[
            "results"
        ]
        self.assertLessEqual(Decimal(cheap[0]["price"]), Decimal(cheap[1]["price"]))
        self.assertGreaterEqual(Decimal(expensive[0]["price"]), Decimal(expensive[1]["price"]))

    def test_product_detail_by_slug(self):
        response = self.client.get("/api/catalog/products/apt-001/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["name"], "Парацетамол")
        self.assertIn("form_display", response.data)

    def test_anonymous_cannot_open_staff_catalog(self):
        self.assertEqual(self.client.get("/api/manager/products/").status_code, 401)

    def test_buyer_cannot_open_staff_catalog(self):
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get("/api/manager/products/").status_code, 403)

    def test_staff_creates_product_with_image(self):
        self.client.force_authenticate(self.staff)
        buffer = io.BytesIO()
        Image.new("RGB", (10, 10), "red").save(buffer, format="PNG")
        image = SimpleUploadedFile("pill.png", buffer.getvalue(), "image/png")
        response = self.client.post(
            "/api/manager/products/",
            {
                "name": "Новый препарат",
                "slug": "new-drug",
                "sku": "APT-100",
                "category": Category.objects.get(slug="vitamins").pk,
                "manufacturer": Manufacturer.objects.get(name="Озон").pk,
                "active_substance": "Тест",
                "form": "tablets",
                "dosage": "10 мг №10",
                "price": "199.00",
                "stock": "5",
                "prescription": "false",
                "is_active": "true",
                "image": image,
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(Product.objects.get(sku="APT-100").image)

    def test_staff_cannot_set_old_price_below_price(self):
        self.client.force_authenticate(self.staff)
        response = self.client.patch(
            f"/api/manager/products/{self.paracetamol.slug}/",
            {"price": "100.00", "old_price": "90.00"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("old_price", response.data)

    def test_staff_updates_stock(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post(
            f"/api/manager/products/{self.ketoprofen.slug}/stock/",
            {"stock": 42},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.ketoprofen.refresh_from_db()
        self.assertEqual(self.ketoprofen.stock, 42)
