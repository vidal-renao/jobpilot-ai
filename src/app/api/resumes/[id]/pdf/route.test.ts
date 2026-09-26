// @vitest-environment node
import {it,expect,vi,beforeEach} from "vitest";
const mocks=vi.hoisted(()=>({cv:vi.fn(),pdf:vi.fn()}));
vi.mock("@/lib/domain/cvs",()=>({getCv:mocks.cv}));
vi.mock("@/lib/cv/pdf",()=>({renderCvPdf:mocks.pdf}));
import {GET} from "./route";
import {DomainError} from "@/lib/domain/shared/errors";
const request=new Request("https://example.test");const params=Promise.resolve({id:"a0000000-0000-4000-8000-00000000000a"});
beforeEach(()=>vi.clearAllMocks());
it("never renders an inaccessible CV",async()=>{mocks.cv.mockResolvedValue(null);expect((await GET(request,{params})).status).toBe(404);expect(mocks.pdf).not.toHaveBeenCalled();});
it("requires an authenticated session",async()=>{mocks.cv.mockRejectedValue(new DomainError("Sign in","unauthenticated"));expect((await GET(request,{params})).status).toBe(401);expect(mocks.pdf).not.toHaveBeenCalled();});
it("sends PDF bytes as a private noncached attachment",async()=>{mocks.cv.mockResolvedValue({snapshot:{}});mocks.pdf.mockResolvedValue(Buffer.from("%PDF-test"));const response=await GET(request,{params});expect(response.headers.get("cache-control")).toBe("private, no-store");expect(response.headers.get("content-type")).toBe("application/pdf");expect(await response.text()).toBe("%PDF-test");});
