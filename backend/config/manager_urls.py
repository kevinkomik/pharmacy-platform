"""Адреса рабочего места персонала: каталог, заказы и отчёты."""

from django.urls import include, path
from rest_framework.routers import SimpleRouter

from catalog.manager_api import ManagerProductViewSet
from orders.api import ManagerOrderViewSet

router = SimpleRouter()
router.register("products", ManagerProductViewSet, basename="manager-product")
router.register("orders", ManagerOrderViewSet, basename="manager-order")

urlpatterns = router.urls + [path("", include("reports.api"))]
