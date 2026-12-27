import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ProductGallery } from "@/components/product-gallery";

const image = (id: number) => ({ id, url: `/${id}.jpg`, thumbnail_url: `/${id}-small.jpg` });
let lessMotion = false;

beforeEach(() => {
  vi.useFakeTimers();
  lessMotion = false;
  vi.stubGlobal("matchMedia", () => ({ matches: lessMotion }));
  // jsdom has no layout: every picture is 100 wide, and scrolling arrives at once.
  Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, value: 100 });
  Element.prototype.scrollTo = function (this: Element, options?: unknown) {
    this.scrollLeft = (options as ScrollToOptions).left ?? 0;
    fireEvent.scroll(this);
  } as typeof Element.prototype.scrollTo;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(count: number) {
  const [cover = null, ...images] = Array.from({ length: count }, (_, id) => image(id + 1));
  render(<ProductGallery product={{ name: "Tea", cover_image: cover, images }} />);
}

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const shown = () =>
  screen.getAllByRole("button", { pressed: true }).map((button) => button.ariaLabel ?? button.getAttribute("aria-label"));

describe("the pictures of a product", () => {
  test("slide by themselves, and start again after the last", () => {
    open(2);
    expect(shown()).toEqual(["Show picture 1 of 2"]);
    wait(4000);
    expect(shown()).toEqual(["Show picture 2 of 2"]);
    wait(4000);
    expect(shown()).toEqual(["Show picture 1 of 2"]);
  });

  test("the arrows go both ways, and around", () => {
    open(3);
    press("Previous picture");
    expect(shown()).toEqual(["Show picture 3 of 3"]);
    press("Next picture");
    expect(shown()).toEqual(["Show picture 1 of 3"]);
  });

  test("a chosen picture stays for the full time", () => {
    open(3);
    wait(3000);
    press("Show picture 2 of 3");
    wait(3000);
    expect(shown()).toEqual(["Show picture 2 of 3"]);
  });

  test("stop when asked, until played again", () => {
    open(2);
    press("Stop the slideshow");
    wait(20_000);
    expect(shown()).toEqual(["Show picture 1 of 2"]);
    press("Play the slideshow");
    wait(4000);
    expect(shown()).toEqual(["Show picture 2 of 2"]);
  });

  test("don't move by themselves for people who prefer less motion", () => {
    lessMotion = true;
    open(2);
    wait(20_000);
    expect(shown()).toEqual(["Show picture 1 of 2"]);
  });

  test("one picture has no controls", () => {
    open(1);
    expect(screen.queryAllByRole("button")).toEqual([]);
  });
});
