import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ client: vi.fn(), cookie: vi.fn(), user: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: m.cookie }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: m.client }));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: m.user }));
import { getActiveProfile, getActiveSkills } from "./active";

function query(data: object[]) {
  const q = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), order: vi.fn(), in: vi.fn(),
    then: (resolve: (v: object) => unknown) => Promise.resolve({ data, error: null }).then(resolve) };
  for (const fn of [q.select, q.eq, q.is, q.order, q.in]) fn.mockReturnValue(q);
  return q;
}
beforeEach(() => { vi.clearAllMocks(); m.user.mockResolvedValue("user-A"); });
describe("owned active profile", () => {
  it("ignores another user's cookie and selects an owned default", async () => {
    const profiles = query([{ id: "A-profile", name: "A", is_default: true }]);
    m.client.mockResolvedValue({ from: () => profiles }); m.cookie.mockReturnValue({ value: "B-profile" });
    expect((await getActiveProfile()).active?.id).toBe("A-profile");
    expect(profiles.eq).toHaveBeenCalledWith("user_id", "user-A");
    expect(profiles.is).toHaveBeenCalledWith("deleted_at", null);
  });
  it("returns no skills when the user has no professional profile", async () => {
    const from = vi.fn(() => query([])); m.client.mockResolvedValue({ from });
    expect(await getActiveSkills()).toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
  });
  it("only loads included references and live master skills owned by the session", async () => {
    const profiles = query([{ id: "A-profile", name: "A", is_default: true }]);
    const links = query([{ master_skill_id: "A-skill" }]);
    const skills = query([{ id: "A-skill", display_name: "SQL" }]);
    m.client.mockResolvedValue({ from: (table: string) => ({ professional_profiles: profiles, pp_skills: links, master_skills: skills })[table] });
    expect(await getActiveSkills()).toEqual([{ id: "A-skill", display_name: "SQL" }]);
    expect(links.eq).toHaveBeenCalledWith("professional_profile_id", "A-profile");
    expect(links.eq).toHaveBeenCalledWith("include", true);
    expect(skills.eq).toHaveBeenCalledWith("user_id", "user-A");
    expect(skills.is).toHaveBeenCalledWith("deleted_at", null);
  });
});
