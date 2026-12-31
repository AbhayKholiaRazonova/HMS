import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { snapshot } from "../services/mockApi";
import { commit, read } from "./laboratory/store";
import { opening, areas, balance } from "./supplies";

export default function Supplies({user,area,state,refresh}) {
  const [busy,work] = useState(false);
  const [message,tell] = useState("");
  const [,reload] = useState(0);
  if(!areas(user).includes(area)) return null;
  const book=state || read(user.facility);
  const store=area==="Stores";
  const moves=(book.supplyMoves || []).filter(m => store || area==="Pharmacy" || m.area===area);
  async function save(event){
    event.preventDefault();
    const form=event.currentTarget;
    const data=Object.fromEntries(new FormData(form));
    work(true);
    try {
      const result=await commit(user.facility,book.revision,{
        action:"Record supply movement", data:{...data,quantity:Number(data.quantity),area}
      },()=>{
        const actor=snapshot().auth.user;
        if(actor?.id!==user.id) throw Error("Session changed");
        return {actor,facility:user.facility};
      });
      form.reset();
      tell(data.item+" saved. Remaining: "+balance(result,data.item));
    }catch(e){tell(e.message)}
    finally{work(false);reload(v=>v+1);refresh?.()}
  }
  return <details className="rounded-xl border bg-card p-4">
    <summary className="cursor-pointer font-semibold">Consumables · {store?"Receive stock":area==="Pharmacy"?"Shared store":"Record usage"}</summary>
    <p className="my-2 text-sm text-muted-foreground">Shared facility stock · Demo opening quantities. New blood and urine samples deduct one container automatically. Record only additional items used.</p>
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
      {Object.keys(opening).map(item=><div key={item} className="rounded-lg bg-muted p-2">{item} <strong>{balance(book,item)}</strong>{balance(book,item)<=5 && " · Low stock"}</div>)}
    </div>
    <form className="my-4 flex flex-wrap items-end gap-3" onSubmit={save}>
      <label>Supply<select name="item" required className="block h-9 rounded-md border bg-background px-2">
        <option value="">Choose supply</option>
        {Object.keys(opening).map(item=><option key={item}>{item}</option>)}
      </select></label>
      <label>Quantity<Input name="quantity" type="number" required min="1" max="100000" defaultValue="1" className="w-24"/></label>
      <label>{store?"Goods receipt ID":"Unique usage reference"}<Input name="reference" required maxLength={100} placeholder={store?"GRN-101":"Service ID + issue number"}/></label>
      <Button disabled={busy}>{store?"Receive supplies":"Record "+area+" usage"}</Button>
    </form>
    <p role="status">{message}</p>
    <h3 className="font-medium">Recent stock movements</h3>
    <div className="max-h-56 overflow-y-auto divide-y text-sm">
      {moves.length===0 && <p>No movements yet.</p>}
      {moves.map(m=><div className="py-2" key={JSON.stringify([m.item,m.reference])}>
        <strong>{m.delta>0?"+":""}{m.delta} {m.item}</strong> · {m.area} · {m.reference} · {m.actor} · {new Date(m.time).toLocaleString()}
      </div>)}
    </div>
  </details>
}
