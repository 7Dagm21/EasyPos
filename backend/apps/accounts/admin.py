from django.contrib import admin

from apps.accounts.models import UserProfile, Workspace, WorkspaceMembership


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "full_name", "is_email_verified")
    list_filter = ("is_email_verified",)
    search_fields = ("user__username", "user__email", "full_name")


class MembershipInline(admin.TabularInline):
    model = WorkspaceMembership
    extra = 0


@admin.register(Workspace)
class WorkspaceAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "created_at")
    search_fields = ("name", "owner__username")
    inlines = [MembershipInline]
