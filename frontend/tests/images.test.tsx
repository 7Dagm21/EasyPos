import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ImageField } from "@/components/image-field";
import { imageProblem, imagesChanged, type StoredImage } from "@/lib/images";

const image = (id: number): StoredImage => ({ id, url: `/${id}`, thumbnail_url: `/${id}-small` });
const picture = (name: string, type = "image/png") => new File(["x"], name, { type });

test("only pictures up to 2 MB can be used", () => {
  const large = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
  expect(imageProblem(picture("tea.png"))).toBeUndefined();
  expect(imageProblem(picture("tea.pdf", "application/pdf"))).toContain("tea.pdf");
  expect(imageProblem(large)).toContain("larger than 2 MB");
});

test("a changed order counts as a change", () => {
  const [a, b] = [image(1), image(2)];
  expect(imagesChanged([a, b], [a, b])).toBe(false);
  expect(imagesChanged([a, b], [b, a])).toBe(true);
  expect(imagesChanged([a], [])).toBe(true);
});

describe("choosing pictures", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  function show(saved: StoredImage[]) {
    function Form() {
      const [images, setImages] = useState(saved);
      return (
        <ImageField
          id="images"
          label="More pictures"
          hint="Up to 4."
          folder="products"
          max={4}
          images={images}
          onChange={setImages}
          onUploadingChange={() => undefined}
        />
      );
    }
    const { container } = render(<Form />);
    const input = container.querySelector("input") as HTMLInputElement;
    return (...files: File[]) => fireEvent.change(input, { target: { files } });
  }

  test("more than fit are refused before uploading", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const choose = show([image(1), image(2), image(3)]);
    choose(picture("d.png"), picture("e.png"));
    expect(screen.getByRole("alert").textContent).toBe("You can add 1 more.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("pictures that uploaded are kept when another one fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json(image(4), { status: 201 }))
        .mockResolvedValueOnce(Response.json({ file: ["Choose a picture."] }, { status: 400 })),
    );
    const choose = show([]);
    choose(picture("good.png"), picture("bad.png"));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Choose a picture."));
    expect(screen.getAllByRole("img")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Remove picture 1" }));
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });
});
