import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import "@testing-library/jest-dom/vitest";

afterEach(() => {
  cleanup();
});

vi.mock("@/lib/i18n/server",()=>({getLocale:async()=>"es",getTranslator:async()=> (await import("@/lib/i18n/core")).translator("es")}));
