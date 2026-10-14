import {describe,it,expect,vi,afterEach} from "vitest";
vi.mock("@/lib/domain/ingestion",()=>({refreshJobCatalogue:vi.fn().mockResolvedValue({skipped:false,verified:2})}));
vi.mock("@/lib/domain/ingestion/mail-sync",()=>({syncMailConnections:vi.fn().mockResolvedValue({skipped:true,reason:"NOT_CONFIGURED"})}));
vi.mock("@/lib/domain/notifications",()=>({notifyUsers:vi.fn().mockResolvedValue([{user:"u1",sent:true}])}));
import {refreshJobCatalogue} from "@/lib/domain/ingestion";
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
  vi.stubEnv("CRON_SECRET","correct-secret");const r=await GET(new Request("https://test/api/cron/jobs",{headers:{authorization:"Bearer correct-secret"}}));expect(r.status).toBe(200);expect(await r.json()).toEqual({catalogue:{skipped:false,verified:2},mail:{skipped:true,reason:"NOT_CONFIGURED"},notify:{users:1,sent:1}});
 });
});
