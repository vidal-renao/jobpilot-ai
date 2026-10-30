import {describe,expect,it} from "vitest";
import {mailText} from "./mail-content";
describe("mail text",()=>{
 it("keeps readable paragraphs and strips active content",()=>{
  const text=mailText('<p>Invitation</p><script>alert(1)</script><p>Friday at 10:00</p><img src="https://tracking.test/pixel">');
  expect(text).toContain("Invitation\nFriday at 10:00");
  expect(text).not.toContain("<script>");
  expect(text).not.toContain("tracking.test");
 });
 it("bounds copied content",()=>expect(mailText("a".repeat(13000))).toHaveLength(12000));
});
