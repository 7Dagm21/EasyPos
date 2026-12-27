import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, Settings, Store, Triangle } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (!user) {
    return null;
  }

  async function handleLogout() {
    await logout();
    void navigate({ to: "/login", search: { redirect: "/dashboard" }, replace: true });
  }

  return (
    <>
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
        <DropdownMenuContent align="end" className="w-56 space-y-1.5 p-1.5 [&_[role=menuitem]]:py-1.5">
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
          <DropdownMenuItem asChild>
            <Link to="/settings/workspaces">
              <Store />
              Workspaces
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setIsSigningOut(true)}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={isSigningOut} onOpenChange={setIsSigningOut}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign out?</DialogTitle>
            <DialogDescription>
              You&apos;ll need your password to sign in again on this device.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSigningOut(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void handleLogout()}>
              Sign out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
