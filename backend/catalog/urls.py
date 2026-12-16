from rest_framework.routers import DefaultRouter

from .api import CategoryViewSet, ManufacturerViewSet, ProductViewSet

router = DefaultRouter()
router.register("categories", CategoryViewSet)
router.register("manufacturers", ManufacturerViewSet)
router.register("products", ProductViewSet, basename="product")

urlpatterns = router.urls
