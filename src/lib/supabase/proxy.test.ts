import {describe,it,expect,vi,beforeEach} from "vitest";
import {NextRequest} from "next/server";
const {getClaims,create}=vi.hoisted(()=>({getClaims:vi.fn(),create:vi.fn()}));
vi.mock("@supabase/ssr",()=>({createServerClient:create}));
import {updateSession} from "./proxy";
beforeEach(()=>{vi.clearAllMocks();create.mockImplementation(()=>({auth:{getClaims}}));});
describe("session routing",()=>{
 it.each(["/auth/confirm", "/auth/callback", "/auth/error", "/about", "/privacy", "/terms"])("allows %s before a cookie session exists",async(path)=>{
  getClaims.mockResolvedValue({data:null});
  const response=await updateSession(new NextRequest(`https://example.test${path}`));
  expect(response.headers.get("location")).toBeNull();
 });
 it("keeps login reachable for valid and invalid sessions",async()=>{
  for(const claims of [null,{sub:"owned"}]){getClaims.mockResolvedValue({data:claims?{claims}:null});const response=await updateSession(new NextRequest("https://example.test/login"));expect(response.headers.get("location")).toBeNull();}
 });
 it("preserves refreshed or cleared cookies when redirecting",async()=>{
  create.mockImplementation((_url,_key,options)=>({auth:{getClaims:async()=>{options.cookies.setAll([{name:"test-session",value:"",options:{maxAge:0,path:"/"}}],{});return {data:null};}}}));
  const response=await updateSession(new NextRequest("https://example.test/settings"));expect(response.headers.get("location")).toBe("https://example.test/login");expect(response.cookies.get("test-session")?.value).toBe("");expect(response.headers.get("cache-control")).toContain("no-store");
 });
});
