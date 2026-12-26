"""Image uploads, and the products and profiles they are saved on. Cloudinary is replaced."""

from unittest.mock import patch

import cloudinary
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError, connection, transaction
from django.test import override_settings
from django.test.utils import CaptureQueriesContext

from apps.accounts.models import Workspace
from apps.inventory.models import Category, Product, ProductImage
from apps.uploads.models import UploadedImage
from tests.helpers import AccountTestCase

User = get_user_model()
UPLOAD = "cloudinary.uploader.upload"
MAX_BYTES = 2 * 1024 * 1024


def cloudinary_answer(file, **options) -> dict:
    """The parts of a real upload response that are used, and one that isn't."""
    return {
        "asset_id": f"asset-{options['public_id']}",
        "public_id": f"{options['folder']}/{options['public_id']}",
        "version": 1766780000,
        "format": "png",
        "width": 800,
        "height": 600,
        "bytes": 54321,
        "etag": "unused",
    }


@override_settings(CLOUDINARY_URL="cloudinary://key:secret@demo")
class ImageTestCase(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        previous = cloudinary.config().cloud_name
        cloudinary.config(cloud_name="demo")
        self.addCleanup(lambda: cloudinary.config(cloud_name=previous))
        patcher = patch("cloudinary.uploader.destroy")
        self.destroy = patcher.start()
        self.addCleanup(patcher.stop)
        self.add_member("almaz", "cashier")
        self.food = Category.objects.create(workspace=self.store, name="Food")

    def deleted(self) -> set[str]:
        """Names of the files deleted from Cloudinary, whose rows must be gone too."""
        public_ids = [call.args[0] for call in self.destroy.call_args_list]
        self.assertFalse(UploadedImage.objects.filter(public_id__in=public_ids).exists())
        return {public_id.rsplit("/", 1)[1] for public_id in public_ids}

    def image(self, name: str, folder: str = "products", user=None, store=None) -> int:
        """The ID of a picture that was uploaded before."""
        store = (store or self.store) if folder == "products" else None
        details = cloudinary_answer(None, folder=f"media/images/{folder}/1", public_id=name)
        del details["etag"]
        return UploadedImage.objects.create(
            **details, folder=folder, workspace=store, uploaded_by=user or self.owner
        ).pk

    def upload(self, folder: str, *, status: int, size: int = 10):
        file = SimpleUploadedFile("tea.png", b"x" * size, content_type="image/png")
        response = self.client.post("/api/uploads/", {"file": file, "folder": folder})
        self.assertEqual(response.status_code, status, response.data)
        return response.data

    def save_product(self, method: str = "patch", *, status: int = 200, **data):
        path = "/api/inventory/products/" + ("TEA/" if method == "patch" else "")
        with self.captureOnCommitCallbacks(execute=True):
            response = getattr(self.client, method)(path, data, format="json")
        self.assertEqual(response.status_code, status, response.data)
        return response.data

    def add_product(self, **data):
        details = {"sku": "TEA", "name": "Tea", "category_id": self.food.pk, "unit_price": 10}
        return self.save_product("post", status=201, **{**details, **data})


class UploadTests(ImageTestCase):
    def test_each_kind_of_picture_has_its_own_folder(self) -> None:
        self.login("owner")
        with patch(UPLOAD, side_effect=cloudinary_answer) as upload:
            product = self.upload("products", status=201)
            profile = self.upload("profiles", status=201)
        saved = UploadedImage.objects.get(pk=product["id"])
        photo = UploadedImage.objects.get(pk=profile["id"])
        self.assertTrue(saved.public_id.startswith(f"media/images/products/{self.store.pk}/"))
        self.assertTrue(photo.public_id.startswith(f"media/images/profiles/{self.owner.pk}/"))
        self.assertEqual((saved.workspace, photo.workspace), (self.store, None))
        self.assertTrue(product["url"].startswith("https://res.cloudinary.com/demo/image/upload/"))
        self.assertIn(f"/v1766780000/{saved.public_id}", product["thumbnail_url"])
        folders = {upload.call_args.kwargs[name] for name in ("folder", "asset_folder")}
        self.assertEqual(folders, {f"media/images/profiles/{self.owner.pk}"})
        self.assertEqual(upload.call_args.kwargs["allowed_formats"], ["jpg", "png", "webp"])

    def test_cloudinarys_details_are_saved(self) -> None:
        self.login("owner")
        with patch(UPLOAD, side_effect=cloudinary_answer):
            self.upload("products", size=MAX_BYTES, status=201)
        saved = UploadedImage.objects.get()
        self.assertEqual(saved.asset_id, f"asset-{saved.public_id.rsplit('/', 1)[1]}")
        self.assertEqual(
            (saved.version, saved.format, saved.width, saved.height, saved.bytes),
            (1766780000, "png", 800, 600, 54321),
        )
        self.assertEqual((saved.folder, saved.uploaded_by), ("products", self.owner))

    def test_who_can_upload(self) -> None:
        self.assertEqual(self.client.post("/api/uploads/").status_code, 401)
        self.login("almaz")
        with patch(UPLOAD, side_effect=cloudinary_answer) as upload:
            self.upload("products", status=403)
            upload.assert_not_called()
            self.upload("profiles", status=201)

    def test_unusable_files_and_folders_are_refused(self) -> None:
        self.login("owner")
        with patch(UPLOAD) as upload:
            self.assertIn("2 MB", self.upload("products", size=MAX_BYTES + 1, status=400)["file"][0])
            self.assertIn("folder", self.upload("../secrets", status=400))
            upload.assert_not_called()
            upload.side_effect = cloudinary.exceptions.BadRequest("Invalid image file")
            self.assertIn("JPG", self.upload("products", status=400)["file"])
        self.assertFalse(UploadedImage.objects.exists())

    def test_cloudinary_problems_are_explained(self) -> None:
        self.login("owner")
        with patch(UPLOAD, side_effect=cloudinary.exceptions.AuthorizationRequired("bad key")):
            with self.assertLogs("apps.uploads.models", "ERROR"):
                detail = str(self.upload("products", status=503)["detail"])
        self.assertNotIn("bad key", detail)
        with override_settings(CLOUDINARY_URL=""):
            self.assertIn("set up", self.upload("products", status=503)["detail"])


class ProductImageTests(ImageTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.login("owner")

    def test_cover_and_up_to_four_more_pictures(self) -> None:
        cover, *ids = [self.image(name) for name in ("cover", *"dcba")]
        self.add_product(cover_image_id=cover, image_ids=ids)
        saved = self.client.get("/api/inventory/products/").data[0]
        self.assertEqual(saved["cover_image"]["id"], cover)
        self.assertEqual([image["id"] for image in saved["images"]], ids)

        five = [*ids, self.image("e")]
        self.assertIn("image_ids", self.save_product(image_ids=five, status=400))
        product = Product.objects.get()
        with self.assertRaises(IntegrityError), transaction.atomic():
            ProductImage.objects.create(product=product, image_id=five[4], position=4)

    def test_replaced_pictures_are_deleted_and_others_kept(self) -> None:
        a, b, c, cover = (self.image(name) for name in ("a", "b", "c", "cover"))
        self.add_product(cover_image_id=cover, image_ids=[a, b])
        self.assertEqual(self.save_product(name="Green tea")["cover_image"]["id"], cover)
        self.assertEqual(self.deleted(), set())

        saved = self.save_product(image_ids=[c, b])
        self.assertEqual([image["id"] for image in saved["images"]], [c, b])
        self.assertEqual(self.deleted(), {"a"})
        self.assertIsNone(self.save_product(cover_image_id=None)["cover_image"])
        self.assertEqual(self.deleted(), {"a", "cover"})

    def test_a_picture_still_used_by_another_product_is_kept(self) -> None:
        shared = self.image("shared")
        self.add_product(cover_image_id=shared)
        self.add_product(sku="MILK", name="Milk", image_ids=[shared])
        self.save_product(cover_image_id=None)
        self.assertEqual(self.deleted(), set())

    def test_only_the_stores_own_uploads_can_be_used(self) -> None:
        self.add_product()
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other Shop")
        for image_id in (
            self.image("x", store=other),
            self.image("photo", folder="profiles"),
            999_999,
        ):
            with self.subTest(image_id):
                self.assertIn("cover_image_id", self.save_product(cover_image_id=image_id, status=400))
                self.assertIn("image_ids", self.save_product(image_ids=[image_id], status=400))

    def test_pictures_are_hidden_but_kept_without_cloudinary(self) -> None:
        cover = self.image("cover")
        self.add_product(cover_image_id=cover)
        with override_settings(CLOUDINARY_URL=""):
            self.assertIsNone(self.save_product(name="Green tea")["cover_image"])
        self.assertEqual(Product.objects.get().cover_image_id, cover)

    def test_listing_products_reads_all_pictures_at_once(self) -> None:
        self.add_product(cover_image_id=self.image("x"), image_ids=[self.image("a")])
        with CaptureQueriesContext(connection) as queries:
            self.client.get("/api/inventory/products/")
            count = len(queries)
        for sku in ("B", "C"):
            self.add_product(
                sku=sku, cover_image_id=self.image(f"{sku}1"), image_ids=[self.image(f"{sku}2")]
            )
        with self.assertNumQueries(count):
            self.client.get("/api/inventory/products/")


class ProfilePhotoTests(ImageTestCase):
    def save_photo(self, status: int = 200, **data):
        with self.captureOnCommitCallbacks(execute=True):
            return self.send("patch", "profile/", {"full_name": "Almaz", **data}, status=status).data

    def test_change_and_remove_the_photo(self) -> None:
        user = User.objects.get(pk=self.login("almaz")["user"]["id"])
        first, second = (self.image(name, folder="profiles", user=user) for name in "ab")
        self.assertEqual(self.save_photo(photo_id=first)["photo"]["id"], first)
        self.assertEqual(self.save_photo()["photo"]["id"], first)
        self.save_photo(photo_id=second)
        self.assertEqual(self.deleted(), {"a"})
        self.assertIsNone(self.save_photo(photo_id=None)["photo"])
        self.assertEqual(self.deleted(), {"a", "b"})

    def test_photo_is_shown_to_the_team_and_must_be_your_own(self) -> None:
        photo = self.image("a", folder="profiles")
        self.login("almaz")
        self.assertIn("photo_id", self.save_photo(photo_id=photo, status=400))
        self.login("owner")
        self.save_photo(photo_id=photo)
        members = self.send("get", "workspace/members/", status=200).data
        photos = {member["username"]: member["photo"] for member in members}
        self.assertEqual(photos["owner"]["id"], photo)
        self.assertIsNone(photos["almaz"])
