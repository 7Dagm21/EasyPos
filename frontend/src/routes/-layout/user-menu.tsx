import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, Settings, Triangle } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { displayName, UserAvatar, UserHandle } from "@/components/user-handle";

export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) {
    return null;
  }

  async function handleLogout() {
    await logout();
    void navigate({ to: "/login", search: { redirect: "/" }, replace: true });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-10 gap-2 rounded-full bg-muted pr-3 pl-1 hover:bg-border aria-expanded:bg-border"
          aria-label={`Account menu for ${displayName(user)}`}
        >
          <UserAvatar user={user} />
          <Triangle className="size-2 rotate-180 fill-current" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 space-y-1">
        <DropdownMenuItem asChild>
          <Link to="/settings/profile">
            <UserHandle user={user} className="gap-2" />
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings />
            Account Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void handleLogout()}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
