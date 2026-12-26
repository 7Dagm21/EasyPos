"""Serializers for image uploads, and for showing images in other apps."""

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.uploads.models import UploadedImage

MAX_MEGABYTES = 2


class ImageSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    url = serializers.URLField()
    thumbnail_url = serializers.URLField()


@extend_schema_field(ImageSerializer(allow_null=True))
class ImageField(serializers.ReadOnlyField):
    """Shows an uploaded image as its links, or null without one."""

    def to_representation(self, value: UploadedImage) -> dict | None:
        return value.links()


class UploadSerializer(serializers.Serializer):
    # Cloudinary checks that it really is a picture.
    file = serializers.FileField()
    folder = serializers.ChoiceField(choices=UploadedImage.Folder.choices)

    def validate_file(self, file):
        if file.size > MAX_MEGABYTES * 1024 * 1024:
            raise serializers.ValidationError(f"Choose a picture up to {MAX_MEGABYTES} MB.")
        return file
