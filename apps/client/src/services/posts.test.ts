import { beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "@/lib/http";
import { getPosts } from "./posts";

vi.mock("@/lib/http", () => ({ http: { get: vi.fn() } }));

describe("post list API filters", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(http.get).mockResolvedValue({ data: { data: [] } } as never);
  });

  it("serializes the Works search using an API-supported post type", async () => {
    await getPosts({
      search: "Sparkle",
      postType: "photoset",
      excludeSelf: true,
      limit: 24,
    });
    const url = vi.mocked(http.get).mock.calls.at(-1)?.[0] as string;
    const params = new URL(url, "https://api.test").searchParams;
    expect(params.get("filter[postType]")).toBe("photoset");
    expect(params.get("filter[search]")).toBe("Sparkle");
    expect(params.get("filter[excludeSelf]")).toBe("true");
  });

  it("serializes multiple supported post types as a comma-separated filter", async () => {
    await getPosts({ postType: ["photoset", "video"] });
    const url = vi.mocked(http.get).mock.calls.at(-1)?.[0] as string;
    expect(
      new URL(url, "https://api.test").searchParams.get("filter[postType]")
    ).toBe(["photoset", "video"].join(","));
  });
});
