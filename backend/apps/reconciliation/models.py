"""Cashier shifts: the cash in a drawer from opening to closing."""

from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, models, transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.notifications.models import Notification


class CashierShiftQuerySet(models.QuerySet):
    def open_for(self, workspace, cashier) -> "CashierShiftQuerySet":
        """The cashier's open shift, at most one."""
        return self.filter(workspace=workspace, cashier=cashier, closed_at=None)

    def with_details(self) -> "CashierShiftQuerySet":
        """With the number of sales, newest first. Counting drops the default order."""
        return (
            self.select_related("cashier")
            .annotate(sales_count=Count("sales"))
            .order_by("-opened_at", "-pk")
        )


class CashierShiftManager(models.Manager.from_queryset(CashierShiftQuerySet)):
    def open(self, workspace, cashier, opening_float: Decimal) -> "CashierShift":
        try:
            with transaction.atomic():
                return self.create(
                    workspace=workspace, cashier=cashier, opening_float=opening_float
                )
        except IntegrityError as error:
            raise ValidationError({"detail": "You already have an open shift."}) from error

    @transaction.atomic
    def close(self, workspace, cashier, counted_cash: Decimal, notes: str = "") -> "CashierShift":
        """Compare the counted cash with what the drawer should hold."""
        # Checkout locks the shift too, so a sale is either counted here or outside the shift.
        shift = self.open_for(workspace, cashier).select_for_update().first()
        if shift is None:
            raise ValidationError({"detail": "You have no open shift."})
        cash_sales = shift.sales.filter(payment_method="cash").aggregate(
            total=Sum("total", default=Decimal("0.00"))
        )["total"]
        shift.expected_cash = shift.opening_float + cash_sales
        shift.counted_cash = counted_cash
        shift.notes = notes
        shift.closed_at = timezone.now()
        shift.save()
        variance = shift.variance
        if variance is not None and variance != Decimal("0.00"):
            direction = "short" if variance < 0 else "over"
            Notification.objects.publish(
                workspace=workspace,
                kind=Notification.KIND_SHIFT_VARIANCE,
                key=f"shift_variance:{shift.pk}",
                title=f"Shift variance ({direction}): {cashier.username}",
                message=(
                    f"{cashier.username} closed a shift with {variance:+.2f} ETB variance "
                    f"(expected {shift.expected_cash:.2f} ETB, counted {shift.counted_cash:.2f} ETB)."
                ),
            )
        return shift


class CashierShift(models.Model):
    """One person's time at the drawer. It is open until `closed_at` is set."""

    workspace = models.ForeignKey(
        "accounts.Workspace", on_delete=models.CASCADE, related_name="shifts"
    )
    cashier = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="shifts"
    )
    opened_at = models.DateTimeField(auto_now_add=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    opening_float = models.DecimalField(
        max_digits=10, decimal_places=2, help_text="Cash in the drawer at the start."
    )
    expected_cash = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Opening float plus cash sales, set when the shift closes.",
    )
    counted_cash = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True, default="")

    objects = CashierShiftManager()

    class Meta:
        ordering = ["-opened_at", "-pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["workspace", "cashier"],
                condition=Q(closed_at=None),
                name="one_open_shift_per_cashier",
            )
        ]

    def __str__(self) -> str:
        return f"{self.cashier} from {self.opened_at:%Y-%m-%d %H:%M}"

    @property
    def variance(self) -> Decimal | None:
        """Below zero when cash is missing. None while the shift is open."""
        if self.counted_cash is None or self.expected_cash is None:
            return None
        return self.counted_cash - self.expected_cash
