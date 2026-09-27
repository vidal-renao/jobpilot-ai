import {render,screen,fireEvent} from "@testing-library/react";
import {useState} from "react";
import {describe,it,expect} from "vitest";
import {Autocomplete} from "./autocomplete";
function Form(){const [value,set]=useState("");return <Autocomplete label="Role" value={value} onValueChange={set} options={["Frontend Developer","Systems Administrator"]}/>;}
describe("role autocomplete",()=>{
 it("filters while typing and commits a keyboard-selected option",()=>{
  render(<Form/>);const input=screen.getByRole("combobox");fireEvent.change(input,{target:{value:"sys"}});expect(screen.getByRole("option")).toHaveTextContent("Systems Administrator");fireEvent.keyDown(input,{key:"ArrowDown"});fireEvent.keyDown(input,{key:"Enter"});expect(input).toHaveValue("Systems Administrator");expect(input).toHaveAttribute("aria-expanded","false");
 });
 it("allows a custom role and dismisses suggestions without erasing it",()=>{
  render(<Form/>);const input=screen.getByRole("combobox");fireEvent.change(input,{target:{value:"Custom specialist"}});fireEvent.keyDown(input,{key:"Escape"});expect(input).toHaveValue("Custom specialist");expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
 });
});
