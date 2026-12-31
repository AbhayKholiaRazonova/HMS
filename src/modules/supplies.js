// Synthetic opening balances per facility. Medicines stay in the batch ledger.
export const opening = {
  "Blood test tube": 100,
  "Urine container": 50,
  "Gloves (pair)": 150,
  "Syringe": 100,
  "Gauze pack": 50,
  "IV set": 30,
  "Sample label": 150,
  "Swab": 100,
  "Test kit": 50,
};
export const sampleSupply = kind =>
  ({ Blood: "Blood test tube", Urine: "Urine container" })[kind];
export const departments = {
  Laboratory: ["LAB_ASSISTANT", "LAB_TECHNICIAN"],
  Ward: ["NURSE", "BED_MANAGER"],
  OPD: ["DOCTOR", "NURSE"],
  Emergency: ["DOCTOR", "NURSE"],
  Radiology: ["RADIOLOGY_TECHNICIAN", "RADIOLOGIST"],
  Surgery: ["SURGEON", "OT_STAFF", "ANAESTHESIOLOGIST"],
  Pharmacy: ["PHARMACIST"],
  Stores: ["STOREKEEPER","HOSPITAL_ADMIN"],
};
export const areas = user => Object.keys(departments).filter(area =>
  departments[area].some(role => user.roles.includes(role)));
export function balance(state, item) {
  return (state.supplyMoves || []).reduce((n,m) => m.item === item ? n+m.delta : n, opening[item]);
}
export function moveSupply(state,user,{item,area,quantity,reference},time,automatic=false) {
  const ref = typeof reference === "string" && reference.trim();
  if (!Object.hasOwn(opening,item) || !ref || ref.length>100 ||
    !Number.isSafeInteger(quantity) || quantity<1 || quantity>100000 ||
    (!automatic && !areas(user).includes(area))) throw Error("Check supply, department, reference and quantity.");
  const delta = area === "Stores" ? quantity : -quantity;
  const moves = state.supplyMoves ??= [];
  if(moves.some(m=>m.item===item && m.reference.toLowerCase()===ref.toLowerCase()))
    throw Error("This supply reference was already recorded.");
  if(balance(state,item)+delta<0) throw Error("Insufficient stock: "+item+". Contact Stores.");
  moves.unshift({item,area,delta,reference:ref,time,actor:user.id,automatic});
}
