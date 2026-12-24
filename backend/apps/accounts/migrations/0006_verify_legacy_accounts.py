"""Mark accounts that predate email verification as verified so they can still sign in."""

from django.db import migrations
from django.db.migrations.recorder import MigrationRecorder


def verify_legacy_accounts(apps, schema_editor):
    alias = schema_editor.connection.alias
    UserProfile = apps.get_model("accounts", "UserProfile")

    # Only accounts created before the column existed are legacy. A missing EmailOTP is not
    # enough: registration rolls its OTP back when the email cannot be delivered.
    introduced = (
        MigrationRecorder(schema_editor.connection)
        .migration_qs.filter(app="accounts", name="0002_userprofile_is_email_verified")
        .first()
    )
    if introduced is None:
        return

    UserProfile.objects.using(alias).filter(
        is_email_verified=False,
        user__date_joined__lt=introduced.applied,
        user__email_otps__isnull=True,
    ).update(is_email_verified=True)


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0005_workspacemembership"),
    ]

    operations = [
        migrations.RunPython(verify_legacy_accounts, migrations.RunPython.noop),
    ]
