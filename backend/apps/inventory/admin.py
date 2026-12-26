from django.contrib import admin

from apps.inventory.models import Category, Product, ProductImage, StockMovement


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "workspace", "slug", "is_active", "updated_at")
    list_filter = ("workspace", "is_active")
    search_fields = ("name", "slug")


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 0
    raw_id_fields = ("image",)
    max_num = ProductImage.MAX_PER_PRODUCT


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("sku", "barcode", "name", "category", "unit_price", "stock", "is_active")
    list_filter = ("category", "is_active")
    search_fields = ("sku", "barcode", "name")
    raw_id_fields = ("cover_image",)
    inlines = [ProductImageInline]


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
