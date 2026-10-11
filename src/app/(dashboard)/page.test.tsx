import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

vi.mock("@/lib/domain/professional-profile/active", () => ({ getActiveSkills: vi.fn().mockResolvedValue([]), getActiveProfile:vi.fn().mockResolvedValue({active:null}) }));

vi.mock("@/lib/domain/settings", () => ({ getSettings: vi.fn().mockResolvedValue({timezone:"Europe/Zurich",job_sort:"recent"}) }));

vi.mock("@/lib/domain/career-profile/personal-info", () => ({ getPersonalInfo: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/pwa/qr", () => ({ installQr: vi.fn().mockResolvedValue({ url: "https://jobpilot.example/install", svg: "<svg></svg>" }) }));

import DashboardPage from "@/app/(dashboard)/page";

function queryResult<T>(data: T[]) {
  const query: {
    select: ReturnType<typeof vi.fn>;
    not: ReturnType<typeof vi.fn>;
    gte: ReturnType<typeof vi.fn>;
    or: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    order: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    range: ReturnType<typeof vi.fn>;
    then: PromiseLike<{ data: T[]; error: null }>["then"];
  } = {
    select: vi.fn(),
    eq: vi.fn(), not:vi.fn(),gte:vi.fn(),or:vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    range: vi.fn(),
    then: (onFulfilled, onRejected) =>
      Promise.resolve({ data, error: null }).then(onFulfilled, onRejected),
  };

  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.not.mockReturnValue(query);query.gte.mockReturnValue(query);query.or.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.range.mockReturnValue(query);
  return query;
}

describe("DashboardPage", () => {
  it("renders the live command center safely with an empty dataset", async () => {
    createClientMock.mockResolvedValue({
      auth: {
        getClaims: vi.fn().mockResolvedValue({ data: null, error: null }),
      },
      from: vi.fn(() => queryResult([])),
    });

    const ui = await DashboardPage();
    render(ui);

    expect(screen.getByText("Mi espacio")).toBeInTheDocument();
    expect(screen.getByText("Bienvenido a JobPilot")).toBeInTheDocument();
    expect(screen.getByText("Compatibles verificadas")).toBeInTheDocument();
    expect(screen.getByText("Coincidencia de habilidades")).toBeInTheDocument();
    expect(screen.getByText("Ofertas para explorar")).toBeInTheDocument();
    expect(screen.getByText("Fuentes del catálogo")).toBeInTheDocument();
    expect(screen.getByText("Añade habilidades a tu perfil profesional para comparar las ofertas.")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
