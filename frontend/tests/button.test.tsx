import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Button } from "@/components/ui/button";

afterEach(cleanup);

test("a busy button shows a spinner with its text and can't be pressed again", () => {
  const onClick = vi.fn();
  const { rerender } = render(<Button onClick={onClick}>Save</Button>);
  expect(screen.getByRole("button").querySelector("svg")).toBeNull();

  rerender(
    <Button onClick={onClick} isBusy>
      Saving...
    </Button>,
  );
  const button = screen.getByRole("button", { name: "Saving..." });
  expect(button.querySelector("svg.animate-spin")).not.toBeNull();
  fireEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();
});
