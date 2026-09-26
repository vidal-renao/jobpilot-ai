import {beforeEach,it,expect,vi} from "vitest";
const mocks=vi.hoisted(()=>({user:vi.fn(),client:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/domain/shared/auth-context",()=>({requireUserId:mocks.user}));
vi.mock("@/lib/supabase/server",()=>({createClient:mocks.client}));
import {exportAccountData} from "./index";
beforeEach(()=>vi.clearAllMocks());
it("rejects export before touching data if no session exists",async()=>{mocks.user.mockRejectedValue(new Error("No session"));await expect(exportAccountData()).rejects.toThrow("No session");expect(mocks.client).not.toHaveBeenCalled();});
it("exports all pages and scopes every table to the current owner",async()=>{
 mocks.user.mockResolvedValue("owner-A");
 const requests:{table:string;filters:unknown[][];offset:number}[]=[];
 mocks.client.mockResolvedValue({from:(table:string)=>{
  const filters:unknown[][]=[];let offset=0;
  const q={select:()=>q,eq:(...args:unknown[])=>{filters.push(args);return q;},order:(column:string)=>{if(table === "favorites") expect(column).toBe("job_id"); if(["account_settings","user_profiles"].includes(table)) expect(column).toBe("user_id"); return q;},range:(start:number)=>{offset=start;return q;},then:(resolve:(v:unknown)=>unknown)=>{
   requests.push({table,filters,offset});
   const data=table==="master_skills" ? Array.from({length:offset===0?500:1},(_,i)=>({id:`skill-${offset+i}`})) : table==="professional_profiles" ? [{id:"profile-A"}] : [];
   return Promise.resolve({data,error:null}).then(resolve);
  }};return q;
 }});
 const result=await exportAccountData(); expect(result.master_skills).toHaveLength(501);
 for(const request of requests) expect(request.filters).toContainEqual(request.table.startsWith("pp_") ? ["professional_profile_id","profile-A"] : [request.table==="profiles"?"id":"user_id","owner-A"]);
});
