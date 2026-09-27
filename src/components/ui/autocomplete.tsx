"use client";
import { useId, useState } from "react";
import { Input, type InputProps } from "./input";

export function Autocomplete({options,value,onValueChange,...props}:Omit<InputProps,"onChange"|"value"> & {options:string[];value:string;onValueChange:(value:string)=>void}) {
 const id=useId();const [open,setOpen]=useState(false);const [active,setActive]=useState(-1);
 const normalized=value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const matches=[...new Set(options)].filter(item=>item.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().includes(normalized)).slice(0,8);
 function choose(item:string){onValueChange(item);setOpen(false);setActive(-1);}
 return <div className="relative" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
  <Input {...props} value={value} role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open && matches.length>0} aria-controls={`${id}-options`} aria-activedescendant={open && active>=0?`${id}-${active}`:undefined} onFocus={()=>setOpen(true)} onChange={event=>{onValueChange(event.target.value);setActive(-1);setOpen(true);}} onKeyDown={event=>{
   if(event.key==="Escape" && open){event.stopPropagation();setOpen(false);}
   if(event.key==="ArrowDown"){event.preventDefault();setOpen(true);setActive(index=>Math.min(index+1,matches.length-1));}
   if(event.key==="ArrowUp"){event.preventDefault();setActive(index=>Math.max(index-1,0));}
   if(event.key==="Enter" && open && active>=0 && matches[active]){event.preventDefault();choose(matches[active]);}
  }}/>
  {open && matches.length>0 && <ul id={`${id}-options`} role="listbox" aria-label={props.label} className="mt-1 max-h-48 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-md">{matches.map((item,index)=><li id={`${id}-${index}`} key={item} role="option" aria-selected={index===active} onPointerDown={event=>event.preventDefault()} onClick={()=>choose(item)} className={`cursor-pointer px-3 py-2 text-sm ${index===active?"bg-blue-50 text-blue-800":"hover:bg-slate-50"}`}>{item}</li>)}</ul>}
 </div>;
}
