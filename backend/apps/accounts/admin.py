from django.contrib import admin

from apps.accounts.models import NewsletterSubscriber, UserProfile, Workspace, WorkspaceMembership


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "full_name", "phone", "otp_enabled")
    list_filter = ("otp_enabled",)
    search_fields = ("user__username", "user__email", "full_name", "phone")
    raw_id_fields = ("photo",)


class MembershipInline(admin.TabularInline):
    model = WorkspaceMembership
    extra = 0


@admin.register(Workspace)
class WorkspaceAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "created_at")
    search_fields = ("name", "owner__username")
    inlines = [MembershipInline]


@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(admin.ModelAdmin):
    list_display = ("email", "created_at")
    search_fields = ("email",)
