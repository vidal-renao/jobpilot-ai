import {describe,it,expect,vi,afterEach} from "vitest";
vi.mock("@/lib/domain/ingestion/smartrecruiters",()=>({refreshRegionalCatalogue:vi.fn().mockResolvedValue({skipped:false,verified:3,failed:0})}));
vi.mock("@/lib/domain/ingestion",()=>({refreshJobCatalogue:vi.fn().mockResolvedValue({skipped:false,verified:2})}));
vi.mock("@/lib/domain/ingestion/mail-sync",()=>({syncMailConnections:vi.fn().mockResolvedValue({skipped:true,reason:"NOT_CONFIGURED"})}));
vi.mock("@/lib/domain/notifications",()=>({notifyUsers:vi.fn().mockResolvedValue([{user:"u1",sent:true}])}));
import {refreshJobCatalogue} from "@/lib/domain/ingestion";
import {syncMailConnections} from "@/lib/domain/ingestion/mail-sync";
import {notifyUsers} from "@/lib/domain/notifications";
import {GET} from "./route";
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
describe("scheduled ingestion access",()=>{
 it("rejects missing, incorrect and non-ASCII credentials before admin access",async()=>{
  vi.stubEnv("CRON_SECRET","correct-secret");
  for(const authorization of ["","Bearer wrong","Bearer éorrect-secret"]){expect((await GET(new Request("https://test/api/cron/jobs",{headers:{authorization}}))).status).toBe(401);}
  expect(refreshJobCatalogue).not.toHaveBeenCalled();
 });
 it("fails closed when unconfigured and runs only with the server secret",async()=>{
  vi.stubEnv("CRON_SECRET","");expect((await GET(new Request("https://test/api/cron/jobs"))).status).toBe(401);
  vi.stubEnv("CRON_SECRET","correct-secret");const r=await GET(new Request("https://test/api/cron/jobs",{headers:{authorization:"Bearer correct-secret"}}));expect(r.status).toBe(200);expect(await r.json()).toEqual({regional:{skipped:false,verified:3,failed:0},catalogue:{skipped:false,verified:2},mail:{skipped:true,reason:"NOT_CONFIGURED"},notify:{users:1,sent:1,failed:0}});
 });
 it("reports a partial mail failure even when catalogue refresh succeeds",async()=>{
  vi.stubEnv("CRON_SECRET","correct-secret");
  vi.mocked(syncMailConnections).mockResolvedValueOnce({skipped:false,connections:[{id:"c1",error:"MAIL_RETRY_REQUIRED"}]});
  const response=await GET(new Request("https://test/api/cron/jobs",{headers:{authorization:"Bearer correct-secret"}}));
  expect(response.status).toBe(503);
  expect(notifyUsers).toHaveBeenCalled();
 });
 it("reports per-user notification failures",async()=>{
  vi.stubEnv("CRON_SECRET","correct-secret");
  vi.mocked(notifyUsers).mockResolvedValueOnce([{user:"u1",sent:false,error:"NOTIFY_COUNTS_UNAVAILABLE"}]);
  expect((await GET(new Request("https://test/api/cron/jobs",{headers:{authorization:"Bearer correct-secret"}}))).status).toBe(503);
 });
});

it("refreshes only public regional jobs without reading mail or notifying users", async () => {
 vi.stubEnv("CRON_SECRET", "correct-secret");
 const response = await GET(new Request("https://test/api/cron/jobs?catalogue=regional", { headers: { authorization: "Bearer correct-secret" } }));
 expect(response.status).toBe(200);
 expect(syncMailConnections).not.toHaveBeenCalled(); expect(notifyUsers).not.toHaveBeenCalled(); expect(refreshJobCatalogue).not.toHaveBeenCalled();
});
