// @vitest-environment node
import {it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
import {renderCvPdf} from "./pdf";
import {extractText,getDocumentProxy} from "unpdf";
it("renders a real multipage PDF with accents and no fabricated dates",async()=>{
 const buffer=await renderCvPdf({version:1,profileId:"a0000000-0000-4000-8000-00000000000a",person:{name:"María Muñoz",title:"Ingeniería",contact:["Basel"],summary:"Experiencia declarada"},sections:[{title:"Experiencia profesional",items:Array.from({length:18},(_,i)=>({sourceId:String(i),label:`Puesto ${i}`,detail:"Empresa",period:"2021 – julio de 2023",body:`Detalle del puesto ${i}: Administración de sistemas y soporte.`,bullets:["Gestión técnica y atención al usuario."]}))}]});
 expect(buffer.subarray(0,5).toString()).toBe("%PDF-");
 const pdf=await getDocumentProxy(new Uint8Array(buffer));
 const page = await pdf.getPage(1);
 const content = await page.getTextContent();
 const name = content.items.find(item => "str" in item && item.str === "María Muñoz");
 const title = content.items.find(item => "str" in item && item.str === "Ingeniería");
 if (!name || !("transform" in name) || !title || !("transform" in title)) throw new Error("Missing CV header");
 expect(name.transform[5]).toBeGreaterThan(title.transform[5] + title.height);
 for (let pageNumber=1; pageNumber<=pdf.numPages; pageNumber++) {
   const pageText=(await (await pdf.getPage(pageNumber)).getTextContent()).items.flatMap(item=>"str" in item ? [item.str] : []).join(" ");
   for(let i=0;i<18;i++) if(new RegExp(`Puesto ${i}(?![0-9])`).test(pageText)) expect(pageText).toContain(`Detalle del puesto ${i}:`);
 }
 const {text,totalPages}=await extractText(pdf,{mergePages:true});
 expect(totalPages).toBeGreaterThan(1); expect(text).toContain("María Muñoz"); expect(text).toContain("Puesto 17"); expect(text).toContain("2021 – julio de 2023"); expect(text).not.toContain("2021-01-01");

});
