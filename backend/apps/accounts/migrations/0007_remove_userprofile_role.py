"""Drop the profile's copy of the role. WorkspaceMembership.role is the only one."""

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0006_verify_legacy_accounts"),
        # Reads UserProfile.role to rebuild old stores, so it has to run first.
        ("sales", "0003_adopt_legacy_store"),
    ]

    operations = [
        migrations.RemoveField(model_name="userprofile", name="role"),
    ]
