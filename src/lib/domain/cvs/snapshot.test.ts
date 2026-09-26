import {describe,it,expect} from "vitest";
import { selectedRows } from "./snapshot";
import {workExperienceSchema,educationSchema} from "@/lib/validations/career-profile";
describe("factual CV selection",()=>{
 it("excludes unselected and removed facts, preserving the profile order",()=>{
 const rows=[{id:"a",name:"A"},{id:"b",name:"B"},{id:"c",name:"C"}];
 expect(selectedRows(rows,[{masterId:"a",included:true,displayOrder:2},{masterId:"b",included:true,displayOrder:1},{masterId:"c",included:false,displayOrder:0},{masterId:"deleted",included:true,displayOrder:0}]).map(x=>x.id)).toEqual(["b","a"]);
 });
 it("preserves year-only periods without manufacturing a date",()=>{
 const result=workExperienceSchema.parse({company:"Example",title:"Engineer",periodLabel:"2021 – julio de 2023"});
 expect(result.startDate).toBeUndefined(); expect(result.endDate).toBeUndefined(); expect(result.periodLabel).toBe("2021 – julio de 2023");
 expect(workExperienceSchema.safeParse({company:"Example",title:"Engineer"}).success).toBe(false);
 });
 it("allows a known qualification with unknown institution",()=>{expect(educationSchema.parse({degree:"ASIR"}).institution).toBeUndefined();});
});
