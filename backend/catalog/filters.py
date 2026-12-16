import django_filters

from .models import Product


class ProductFilter(django_filters.FilterSet):
    """Фильтры каталога. Имена параметров совпадают с параметрами адреса на витрине."""

    category = django_filters.CharFilter(field_name="category__slug", lookup_expr="exact")
    form = django_filters.CharFilter(field_name="form", lookup_expr="exact")
    prescription = django_filters.BooleanFilter(field_name="prescription")
    price_min = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    price_max = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    in_stock = django_filters.BooleanFilter(method="filter_in_stock")
    on_sale = django_filters.BooleanFilter(method="filter_on_sale")
    q = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = Product
        fields = [
            "category",
            "form",
            "prescription",
            "price_min",
            "price_max",
            "in_stock",
            "on_sale",
        ]

    def filter_in_stock(self, queryset, name, value):
        return queryset.filter(stock__gt=0) if value else queryset

    def filter_on_sale(self, queryset, name, value):
        return queryset.on_sale() if value else queryset

    def filter_search(self, queryset, name, value):
        text = value.strip()
        return queryset.search(text) if text else queryset
