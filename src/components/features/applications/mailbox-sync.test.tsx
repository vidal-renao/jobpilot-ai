import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const m=vi.hoisted(()=>({refresh:vi.fn(),enable:vi.fn(),fetch:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:m.refresh})}));
vi.mock("@/app/(dashboard)/responses/actions",()=>({enableResponseContent:m.enable}));
import {MailboxSync} from "./mailbox-sync";
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("fetch",m.fetch);m.enable.mockResolvedValue({success:true});m.fetch.mockResolvedValue({ok:true,json:async()=>({events:2,errors:0})});});
afterEach(()=>{vi.unstubAllGlobals();});
describe("mailbox reply controls",()=>{
 it("offers connection without reading any mailbox when disconnected",()=>{
  render(<MailboxSync enabled={false} connected={false}/>);
  expect(screen.getByRole("link",{name:"Conectar Outlook / Hotmail"})).toHaveAttribute("href","/api/integrations/microsoft/connect");
  expect(m.fetch).not.toHaveBeenCalled();
 });
 it("requires the content opt-in before automatically reading replies",async()=>{
  render(<MailboxSync enabled={false} connected/>);
  expect(m.fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Activar respuestas con texto"}));
  await waitFor(()=>expect(m.enable).toHaveBeenCalledWith(true));
  expect(m.fetch).not.toHaveBeenCalled();
 });
 it("reports a mailbox failure instead of claiming successful synchronisation",async()=>{
  m.fetch.mockResolvedValueOnce({ok:true,json:async()=>({events:0,errors:1})});
  render(<MailboxSync enabled={false} connected/>);
  fireEvent.click(screen.getByRole("button",{name:"Actualizar respuestas"}));
  await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Alguna cuenta"));
  expect(m.fetch).toHaveBeenCalledWith("/api/integrations/microsoft/sync",{method:"POST"});
 });
});
