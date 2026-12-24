"""Sales API: checkout and recent receipts."""

from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import get_user_workspace
from apps.sales.models import Sale
from apps.sales.serializers import CheckoutSerializer, SaleSerializer


class SaleViewSet(viewsets.GenericViewSet):
    """Everyone in the store can sell and see its receipts."""

    serializer_class = SaleSerializer
    RECENT_COUNT = 50

    def get_queryset(self):
        return (
            Sale.objects.filter(workspace=get_user_workspace(self.request.user))
            .select_related("cashier")
            .prefetch_related("items")
        )

    def list(self, request):
        """The latest receipts."""
        sales = self.get_queryset()[: self.RECENT_COUNT]
        return Response({"sales": self.get_serializer(sales, many=True).data})

    @extend_schema(request=CheckoutSerializer, responses={201: SaleSerializer})
    @action(detail=False, methods=["post"])
    def checkout(self, request):
        """Sell the items in a cart and take them out of stock."""
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        details = dict(serializer.validated_data)
        sale = Sale.objects.checkout(
            get_user_workspace(request.user), request.user, details.pop("items"), **details
        )
        return Response(self.get_serializer(sale).data, status=status.HTTP_201_CREATED)
