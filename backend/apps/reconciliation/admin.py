"""Admin registrations for EasyPOS reconciliation."""

from django.contrib import admin

from apps.reconciliation.models import CashierShift


@admin.register(CashierShift)
class CashierShiftAdmin(admin.ModelAdmin):
    list_display = ("cashier", "workspace", "opened_at", "closed_at", "expected_cash", "counted_cash")
    list_filter = ("opened_at",)
    search_fields = ("cashier__username", "workspace__name")
