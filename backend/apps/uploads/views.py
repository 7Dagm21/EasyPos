"""The one endpoint that every image is uploaded to."""

from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.accounts.models import WorkspaceMembership
from apps.accounts.permissions import require_workspace_roles
from apps.uploads.models import UploadedImage
from apps.uploads.serializers import ImageSerializer, UploadSerializer


class UploadViewSet(viewsets.ViewSet):
    """Upload a picture first, then save its `id` on the product or profile it belongs to."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "uploads"

    @extend_schema(request=UploadSerializer, responses={201: ImageSerializer})
    def create(self, request):
        serializer = UploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        folder = serializer.validated_data["folder"]
        workspace = None
        if folder == UploadedImage.Folder.PRODUCTS:
            workspace = require_workspace_roles(
                request.user, (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER)
            ).workspace
        image = UploadedImage.objects.upload(
            serializer.validated_data["file"], folder, request.user, workspace
        )
        return Response(image.links(), status=status.HTTP_201_CREATED)
