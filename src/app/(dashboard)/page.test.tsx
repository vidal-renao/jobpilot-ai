import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

vi.mock("@/lib/domain/professional-profile/active", () => ({ getActiveSkills: vi.fn().mockResolvedValue([]) }));

vi.mock("@/lib/domain/settings", () => ({ getSettings: vi.fn().mockResolvedValue({timezone:"Europe/Zurich",job_sort:"recent"}) }));

import DashboardPage from "@/app/(dashboard)/page";

function queryResult<T>(data: T[]) {
  const query: {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    order: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    then: PromiseLike<{ data: T[]; error: null }>["then"];
  } = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    then: (onFulfilled, onRejected) =>
      Promise.resolve({ data, error: null }).then(onFulfilled, onRejected),
  };

  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  return query;
}

describe("DashboardPage", () => {
  it("renders the live command center safely with an empty dataset", async () => {
    createClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
      from: vi.fn(() => queryResult([])),
    });

    const ui = await DashboardPage();
    render(ui);

    expect(screen.getByText("JobPilot Command Center")).toBeInTheDocument();
    expect(screen.getByText("Tu búsqueda de empleo, en movimiento")).toBeInTheDocument();
    expect(screen.getByText("Ofertas activas")).toBeInTheDocument();
    expect(screen.getByText("Coincidencia de habilidades")).toBeInTheDocument();
    expect(screen.getByText("Mejores oportunidades ahora")).toBeInTheDocument();
    expect(screen.getByText("Estado del sistema")).toBeInTheDocument();
    expect(screen.getByText("Añade habilidades a tu perfil profesional para comparar las ofertas.")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
