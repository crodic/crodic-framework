import { describe, expect, it } from "vitest";
import { createSignUpFormSchema } from "./schema";

const schema = createSignUpFormSchema(
  (key) => key,
  (key) => key
);
const account = {
  role: "fan",
  displayName: "Creator",
  locationLabel: "  Đà Lạt  ",
  specialties: [],
  firstName: "Creator",
  lastName: "",
  email: "creator@example.com",
  password: "valid-password",
  confirmPassword: "valid-password",
};

describe("sign-up profile data", () => {
  it("preserves the user-entered location without a translated city key", () => {
    const result = schema.parse(account);
    expect(result.locationLabel).toBe("Đà Lạt");
    expect(result).not.toHaveProperty("locationKey");
  });

  it("requires a real location instead of supplying a default city", () => {
    expect(schema.safeParse({ ...account, locationLabel: "   " }).success).toBe(
      false
    );
    expect(
      schema.safeParse({ ...account, locationLabel: undefined }).success
    ).toBe(false);
  });
});
