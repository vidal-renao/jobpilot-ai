import { describe, it, expect } from "vitest";
import { recipientLines } from "./style";

describe("recipientLines", () => {
  it("adds the attention line only when the contact person is known and skips unknown companies", () => {
    expect(recipientLines("de", { company: "Muster AG", location: "Basel, BS", contact: { gender: "f", name: "Laura Meier", source: "ad" } })).toEqual(["Muster AG", "z. H. Frau Laura Meier", "Basel, BS"]);
    expect(recipientLines("en", { company: "Acme", location: null, contact: { gender: "x", name: "Alex Keller", source: "user" } })).toEqual(["Acme", "Attn: Alex Keller"]);
    expect(recipientLines("es", { company: "No indicada", location: "Zürich", contact: null })).toEqual(["Zürich"]);
  });
});
