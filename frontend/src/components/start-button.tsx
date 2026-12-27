import { Link } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface StartButtonProps {
  className?: string;
}

/** The main action of the homepage and the about page. */
export function StartButton({ className }: StartButtonProps) {
  const { isAuthenticated } = useAuth();
  return (
    <Button size="lg" className={cn("h-12 px-6 text-base", className)} asChild>
      {isAuthenticated ? (
        <Link to="/dashboard">Open your dashboard</Link>
      ) : (
        <Link to="/login">Get Started</Link>
      )}
    </Button>
  );
}
