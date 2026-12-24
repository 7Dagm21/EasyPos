from django.contrib import admin

from apps.sales.models import Sale, SaleItem


class SaleItemInline(admin.TabularInline):
    model = SaleItem
    extra = 0
    readonly_fields = ("sku", "product_name", "quantity", "unit_price", "subtotal")


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = ("receipt_number", "cashier", "customer_name", "payment_method", "total", "currency", "created_at")
    list_filter = ("payment_method", "created_at")
    search_fields = ("receipt_number", "customer_name", "cashier__username")
    inlines = [SaleItemInline]
