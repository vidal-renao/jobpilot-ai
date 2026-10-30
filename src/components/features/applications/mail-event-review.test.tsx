import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {beforeEach,describe,expect,it,vi} from "vitest";
const m=vi.hoisted(()=>({review:vi.fn(),refresh:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:m.refresh})}));
vi.mock("@/app/(dashboard)/responses/actions",()=>({reviewReply:m.review}));
import {MailEventReview} from "./mail-event-review";
beforeEach(()=>{vi.clearAllMocks();m.review.mockResolvedValue({success:true});});
describe("manual reply review",()=>{
 it("does not change an association until the owner chooses and confirms a target",async()=>{
  render(<MailEventReview eventId="event-1" kind="received" needsReview candidates={[{jobId:"job-a",position:"Support",company:"Employer A"},{jobId:"job-b",position:"Engineer",company:"Employer B"}]}/>);
  fireEvent.click(screen.getByText("Vinculación por revisar"));
  expect(screen.getByRole("button",{name:"Confirmar vinculación"})).toBeDisabled();
  expect(m.review).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Candidatura correcta"),{target:{value:"job-b"}});
  fireEvent.change(screen.getByLabelText("Tipo de respuesta"),{target:{value:"interview"}});
  fireEvent.click(screen.getByRole("button",{name:"Confirmar vinculación"}));
  await waitFor(()=>expect(m.review).toHaveBeenCalledWith("event-1","job-b","interview"));
  expect(m.refresh).toHaveBeenCalled();
 });
 it("keeps confirmed associations editable",()=>{
  render(<MailEventReview eventId="event-1" kind="received" candidates={[]}/>);
  expect(screen.getByText("Revisar vinculación")).toBeInTheDocument();
  expect(m.review).not.toHaveBeenCalled();
 });
});
