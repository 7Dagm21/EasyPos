import { cn } from "cn";
import type { ComponentProps } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { StoredImage } from "@/lib/images";

/** The fields every user-like API object has: the session user, a profile, or a team member. */
export interface UserIdentity {
  username: string;
  full_name?: string;
  email?: string;
  photo?: StoredImage | null;
}

type AvatarSize = ComponentProps<typeof Avatar>["size"];

export function displayName(user: UserIdentity): string {
  return user.full_name?.trim() || user.username;
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return letters.map((word) => Array.from(word)[0] ?? "").join("").toUpperCase();
}

interface UserAvatarProps {
  user: UserIdentity;
  size?: AvatarSize;
}

/** The photo, or initials without one. Hidden from screen readers, so show or label the name next to it. */
export function UserAvatar({ user, size }: UserAvatarProps) {
  return (
    <Avatar size={size} aria-hidden="true">
      {user.photo && <AvatarImage src={user.photo.thumbnail_url} alt="" />}
      <AvatarFallback className="bg-primary font-medium text-primary-foreground">
        {initials(displayName(user))}
      </AvatarFallback>
    </Avatar>
  );
}

interface UserHandleProps extends UserAvatarProps {
  /** Short text after the name, such as "(you)". */
  note?: string;
  className?: string;
}

/** Avatar, name, and email. Shows the username when the account has no email. */
export function UserHandle({ user, size, note, className }: UserHandleProps) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3 text-sm", className)}>
      <UserAvatar user={user} size={size} />
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">
          {displayName(user)}
          {note && <span className="font-normal text-muted-foreground"> {note}</span>}
        </p>
        <p className="truncate text-muted-foreground">{user.email || user.username}</p>
      </div>
    </div>
  );
}
