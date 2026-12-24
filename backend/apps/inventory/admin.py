from django.contrib import admin

from apps.inventory.models import Category, Product, StockMovement


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "workspace", "slug", "is_active", "updated_at")
    list_filter = ("workspace", "is_active")
    search_fields = ("name", "slug")


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("sku", "barcode", "name", "category", "unit_price", "stock", "is_active")
    list_filter = ("category", "is_active")
    search_fields = ("sku", "barcode", "name")


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = (
        "product",
        "movement_type",
        "quantity_delta",
        "stock_before",
        "stock_after",
        "performed_by",
        "created_at",
    )
    list_filter = ("movement_type",)
    search_fields = ("product__sku", "product__name", "reference", "reason")
