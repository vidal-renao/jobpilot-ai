import {describe,it,expect,vi,beforeEach} from "vitest";
import {NextRequest} from "next/server";
const {getUser,create}=vi.hoisted(()=>({getUser:vi.fn(),create:vi.fn()}));
vi.mock("@supabase/ssr",()=>({createServerClient:create}));
import {updateSession} from "./proxy";
beforeEach(()=>{vi.clearAllMocks();create.mockImplementation(()=>({auth:{getUser}}));});
describe("session routing",()=>{
 it.each(["/auth/confirm", "/auth/callback", "/auth/error"])("allows %s before a cookie session exists",async(path)=>{
  getUser.mockResolvedValue({data:{user:null}});
  const response=await updateSession(new NextRequest(`https://example.test${path}`));
  expect(response.headers.get("location")).toBeNull();
 });
 it("keeps login reachable for valid and invalid sessions",async()=>{
  for(const user of [null,{id:"owned"}]){getUser.mockResolvedValue({data:{user}});const response=await updateSession(new NextRequest("https://example.test/login"));expect(response.headers.get("location")).toBeNull();}
 });
 it("preserves refreshed or cleared cookies when redirecting",async()=>{
  create.mockImplementation((_url,_key,options)=>({auth:{getUser:async()=>{options.cookies.setAll([{name:"test-session",value:"",options:{maxAge:0,path:"/"}}],{});return {data:{user:null}};}}}));
  const response=await updateSession(new NextRequest("https://example.test/settings"));expect(response.headers.get("location")).toBe("https://example.test/login");expect(response.cookies.get("test-session")?.value).toBe("");expect(response.headers.get("cache-control")).toContain("no-store");
 });
});
