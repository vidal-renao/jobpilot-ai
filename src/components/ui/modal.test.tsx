import {render,screen,fireEvent} from "@testing-library/react";
import {useState} from "react";
import {describe,it,expect} from "vitest";
import {Modal} from "./modal";
function Form(){const [open,setOpen]=useState(false);const [value,setValue]=useState("");return <><button onClick={()=>setOpen(true)}>Open</button><Modal title="Profile" open={open} onClose={()=>setOpen(false)}><input aria-label="Role" value={value} onChange={e=>setValue(e.target.value)}/><button>Save</button></Modal></>;}
describe("modal focus",()=>{
 it("keeps typing focus across rerenders with an inline close callback",()=>{
  render(<Form/>);screen.getByRole("button",{name:"Open"}).focus();fireEvent.click(screen.getByRole("button",{name:"Open"}));const input=screen.getByRole("textbox");input.focus();fireEvent.change(input,{target:{value:"frontend"}});expect(input).toHaveFocus();expect(input).toHaveValue("frontend");fireEvent.keyDown(input,{key:"Escape"});expect(screen.queryByRole("dialog")).not.toBeInTheDocument();expect(screen.getByRole("button",{name:"Open"})).toHaveFocus();
 });
 it("keeps tab navigation inside the dialog",()=>{
  render(<Form/>);fireEvent.click(screen.getByRole("button",{name:"Open"}));const last=screen.getByRole("button",{name:"Save"});last.focus();fireEvent.keyDown(last,{key:"Tab"});expect(screen.getByRole("button",{name:"Cerrar ventana"})).toHaveFocus();
 });
});
