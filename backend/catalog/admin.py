from django.contrib import admin
from django.utils.html import format_html

from .models import Category, Manufacturer, Product


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "parent", "slug")
    list_select_related = ("parent",)
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Manufacturer)
class ManufacturerAdmin(admin.ModelAdmin):
    list_display = ("name", "country")
    search_fields = ("name",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "sku",
        "form",
        "category",
        "manufacturer",
        "price",
        "stock",
        "prescription",
        "is_active",
    )
    list_editable = ("price", "stock", "is_active")
    list_filter = ("is_active", "prescription", "form", "category", "manufacturer")
    list_select_related = ("category", "manufacturer")
    search_fields = ("name", "sku", "active_substance")
    prepopulated_fields = {"slug": ("name",)}
    autocomplete_fields = ("category", "manufacturer")
    readonly_fields = ("image_preview", "created_at", "updated_at")

    @admin.display(description="Превью")
    def image_preview(self, product):
        if not product.image:
            return "—"
        return format_html('<img src="{}" style="max-height:150px">', product.image.url)
