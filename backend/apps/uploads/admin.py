from django.contrib import admin

from apps.uploads.models import UploadedImage


@admin.register(UploadedImage)
class UploadedImageAdmin(admin.ModelAdmin):
    """To look at only: adding or deleting a row here wouldn't change Cloudinary."""

    list_display = ("public_id", "workspace", "format", "width", "height", "bytes", "created_at")
    list_filter = ("folder", "workspace")
    search_fields = ("public_id", "asset_id")

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
