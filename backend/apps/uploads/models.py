"""Pictures kept on Cloudinary, with what Cloudinary reports about each."""

import logging
import uuid

import cloudinary
import cloudinary.uploader
from django.conf import settings
from django.db import models, transaction
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError

logger = logging.getLogger(__name__)


class ImageUploadError(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "The image couldn't be uploaded. Try again in a moment."


class UploadedImageManager(models.Manager["UploadedImage"]):
    FORMATS = ("jpg", "png", "webp")
    # Below Gunicorn's 30-second limit, so a slow upload gets a clear error.
    TIMEOUT_SECONDS = 20
    # Shrunk while uploading, which also removes details such as where a photo was taken.
    STORED_SIZE = {"width": 1600, "height": 1600, "crop": "limit"}

    def upload(self, file, folder: str, user, workspace=None) -> "UploadedImage":
        """Send a picture to Cloudinary and save its details.

        Products' pictures belong to a store, and profile photos to a person.
        """
        if not settings.CLOUDINARY_URL:
            raise ImageUploadError("Image uploads aren't set up on this server yet.")
        path = f"media/images/{folder}/{workspace.pk if workspace else user.pk}"
        try:
            result = cloudinary.uploader.upload(
                file,
                folder=path,
                # Where the console shows it. Without this, an account's default folder wins.
                asset_folder=path,
                public_id=uuid.uuid4().hex,
                resource_type="image",
                allowed_formats=list(self.FORMATS),
                transformation=self.STORED_SIZE,
                timeout=self.TIMEOUT_SECONDS,
            )
        except cloudinary.exceptions.BadRequest as exc:
            logger.warning("Cloudinary refused an image: %s", exc)
            raise ValidationError({"file": "Choose a JPG, PNG, or WebP picture."}) from exc
        except (cloudinary.exceptions.Error, ValueError) as exc:
            logger.exception("Cloudinary upload failed")
            raise ImageUploadError from exc
        return self.create(
            folder=folder,
            workspace=workspace,
            uploaded_by=user,
            **{field: result[field] for field in UploadedImage.CLOUDINARY_FIELDS},
        )

    def for_products(self, workspace) -> "models.QuerySet[UploadedImage]":
        return self.filter(folder=UploadedImage.Folder.PRODUCTS, workspace=workspace)

    def for_profile(self, user) -> "models.QuerySet[UploadedImage]":
        return self.filter(folder=UploadedImage.Folder.PROFILES, uploaded_by=user)

    @transaction.atomic
    def delete_unused(self, image_ids) -> None:
        """Delete those of the given pictures that no product or profile shows any more."""
        unused = self.filter(
            pk__in=image_ids, cover_of=None, product_images=None, profiles=None
        )
        public_ids = list(unused.values_list("public_id", flat=True))
        self.filter(public_id__in=public_ids).delete()

        def delete_files() -> None:
            # A failure here only leaves a file behind.
            for public_id in public_ids:
                try:
                    cloudinary.uploader.destroy(public_id, invalidate=True, timeout=5)
                except (cloudinary.exceptions.Error, ValueError):
                    logger.exception("Couldn't delete image %s", public_id)

        if public_ids and settings.CLOUDINARY_URL:
            transaction.on_commit(delete_files)


class UploadedImage(models.Model):
    class Folder(models.TextChoices):
        PRODUCTS = "products", "Products"
        PROFILES = "profiles", "Profiles"

    CLOUDINARY_FIELDS = ("asset_id", "public_id", "version", "format", "width", "height", "bytes")
    DISPLAY = {"width": 1200, "height": 1200, "crop": "limit"}
    # A square around the most interesting part, for pictures that aren't square already.
    THUMBNAIL = {"width": 400, "height": 400, "crop": "fill", "gravity": "auto"}

    asset_id = models.CharField(
        max_length=64, unique=True, help_text="Cloudinary's own ID. It never changes."
    )
    public_id = models.CharField(
        max_length=255, unique=True, help_text="The folder and name, used in the picture's address."
    )
    version = models.PositiveBigIntegerField(help_text="Part of the address.")
    format = models.CharField(max_length=10)
    width = models.PositiveIntegerField(help_text="In pixels, as stored.")
    height = models.PositiveIntegerField(help_text="In pixels, as stored.")
    bytes = models.PositiveIntegerField(help_text="File size, as stored.")

    folder = models.CharField(max_length=20, choices=Folder.choices)
    workspace = models.ForeignKey(
        "accounts.Workspace",
        on_delete=models.CASCADE,
        related_name="+",
        null=True,
        blank=True,
        help_text="Empty for profile photos.",
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, related_name="+", null=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UploadedImageManager()

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.public_id

    def link(self, size: dict) -> str:
        """The picture's address, in the format and quality that suit each browser."""
        return cloudinary.CloudinaryImage(self.public_id, version=self.version).build_url(
            **size, fetch_format="auto", quality="auto", secure=True
        )

    def links(self) -> dict | None:
        """What the API shows. None while Cloudinary isn't set up."""
        if not settings.CLOUDINARY_URL:
            return None
        return {
            "id": self.pk,
            "url": self.link(self.DISPLAY),
            "thumbnail_url": self.link(self.THUMBNAIL),
        }
