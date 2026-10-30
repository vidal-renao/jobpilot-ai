import { describe, expect, it, vi } from "vitest";
vi.mock("server-only",()=>({}));
import { processMailEvents } from "./mail-events";
import type { TrackedApplication } from "./mail-status";
const tracked = ():TrackedApplication[]=>[{jobId:"job-a",status:"applied",company:"Example Tech AG",jobUrl:null,position:"IT Support Engineer"}];
const message={id:"GraphMessageId",internetMessageId:"<synthetic@example.test>",receivedAt:"2026-10-20T08:00:00Z",from:"hr@example-tech.test",to:["candidate@hotmail.com"],subject:"Ihre Bewerbung",html:"Leider können wir Ihre Bewerbung nicht berücksichtigen.",webLink:"https://outlook.live.com/mail/id/synthetic"};
describe("atomic mail processing",()=>{
 it("sends only the matched owner's data to the transactional RPC",async()=>{
  const rpc=vi.fn().mockResolvedValue({data:true,error:null});
  expect(await processMailEvents({rpc} as never,"owner-a","candidate@hotmail.com",[message],tracked())).toBe(1);
  expect(rpc).toHaveBeenCalledWith("record_application_mail_event",expect.objectContaining({p_user:"owner-a",p_job:"job-a",p_mailbox:"candidate@hotmail.com",p_kind:"rejected",p_body:message.html,p_url:message.webLink}));
 });
 it("does not count retries as new events",async()=>{
  const rpc=vi.fn().mockResolvedValue({data:false,error:null});
  expect(await processMailEvents({rpc} as never,"owner-a","candidate@hotmail.com",[message],tracked())).toBe(0);
 });
 it("fails on a write error so the mailbox cursor can retry",async()=>{
  const rpc=vi.fn().mockResolvedValue({data:null,error:{message:"unavailable"}});
  await expect(processMailEvents({rpc} as never,"owner-a","candidate@hotmail.com",[message],tracked())).rejects.toThrow("MAIL_EVENT_WRITE_FAILED");
 });
 it("ignores unrelated messages and never calls storage",async()=>{
  const rpc=vi.fn();
  expect(await processMailEvents({rpc} as never,"owner-a","candidate@hotmail.com",[{...message,from:"shop@unrelated.test",subject:"Newsletter",html:"Special offer"}],tracked())).toBe(0);
  expect(rpc).not.toHaveBeenCalled();
 });
});
