import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ImageField } from "@/components/image-field";
import {
  cropArea,
  type FormImage,
  imageProblem,
  imagesChanged,
  type StoredImage,
  uploadImages,
} from "@/lib/images";

// jsdom can't draw pictures, so cropping is one press that keeps the file as it is.
vi.mock("@/components/crop-dialog", () => ({
  CropDialog: ({ file, onCrop }: { file: File; onCrop: (file: File) => void }) => (
    <button onClick={() => onCrop(file)}>Use {file.name}</button>
  ),
}));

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

describe("the part of a picture that is kept", () => {
  // 1000 x 500 pixels, filling a 250 pixel frame.
  const media = { width: 500, naturalWidth: 1000, naturalHeight: 500 };

  test("the middle square at first, and less of it when zoomed in", () => {
    expect(cropArea(media, 250, { x: 0, y: 0 }, 1)).toEqual({ x: 250, y: 0, size: 500 });
    expect(cropArea(media, 250, { x: 0, y: 0 }, 2)).toEqual({ x: 375, y: 125, size: 250 });
  });

  test("dragging the picture right shows its left side", () => {
    expect(cropArea(media, 250, { x: 125, y: 0 }, 1)).toEqual({ x: 0, y: 0, size: 500 });
  });

  test("zoomed out, it is whole with space above and below", () => {
    expect(cropArea(media, 250, { x: 0, y: 0 }, 0.5)).toEqual({ x: 0, y: -250, size: 1000 });
  });
});

describe("choosing pictures", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    let count = 0;
    URL.createObjectURL = () => `blob:${++count}`;
    URL.revokeObjectURL = () => undefined;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  function show(saved: StoredImage[]) {
    function Form() {
      const [images, setImages] = useState<FormImage[]>(saved);
      const [result, setResult] = useState("");
      const save = () =>
        uploadImages(images, "products", setImages).then(
          (ids) => setResult(`Saved ${ids.join()}`),
          (error: Error) => setResult(error.message),
        );
      return (
        <>
          <ImageField
            id="images"
            label="More pictures"
            hint="Up to 4."
            max={4}
            images={images}
            onChange={setImages}
            disabled={false}
          />
          <button onClick={() => void save()}>Save</button>
          <output>{result}</output>
        </>
      );
    }
    const { container } = render(<Form />);
    const input = container.querySelector("input") as HTMLInputElement;
    return (...files: File[]) => fireEvent.change(input, { target: { files } });
  }

  function crop(...names: string[]) {
    for (const name of names) {
      fireEvent.click(screen.getByRole("button", { name: `Use ${name}` }));
    }
  }

  const save = () => fireEvent.click(screen.getByRole("button", { name: "Save" }));

  test("more than fit are refused", () => {
    const choose = show([image(1), image(2), image(3)]);
    choose(picture("d.png"), picture("e.png"));
    expect(screen.getByRole("alert").textContent).toBe("You can add 1 more.");
    expect(screen.getAllByRole("img")).toHaveLength(3);
  });

  test("a chosen picture is previewed, and uploaded only on save", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(image(9), { status: 201 }));
    const choose = show([image(1)]);
    choose(picture("removed.png"), picture("kept.png"));
    crop("removed.png", "kept.png");
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("src"))).toEqual([
      "/1-small",
      "blob:1",
      "blob:2",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Remove picture 2" }));
    expect(fetchMock).not.toHaveBeenCalled();

    save();
    await screen.findByText("Saved 1,9");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0][1].body.get("file") as File).name).toBe("kept.png");
  });

  test("saving again after an error uploads only what failed", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json(image(8), { status: 201 }))
      .mockResolvedValueOnce(Response.json({ file: ["Choose a picture."] }, { status: 400 }))
      .mockResolvedValueOnce(Response.json(image(9), { status: 201 }));
    const choose = show([]);
    choose(picture("good.png"), picture("bad.png"));
    crop("good.png", "bad.png");
    save();
    await screen.findByText("bad.png: Choose a picture.");
    save();
    await screen.findByText("Saved 8,9");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
