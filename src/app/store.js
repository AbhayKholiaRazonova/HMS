import {
  configureStore,
  createSlice,
  createAction,
  createSelector,
} from "@reduxjs/toolkit";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { snapshot, api } from "../services/mockApi";
import { navigation } from "../config/navigation";
import { hasPermission } from "../utils/authorization";
const sync = createAction("refresh"),
  initial = snapshot();
const slices = Object.fromEntries(
  Object.keys(initial).map((name) => [
    name,
    createSlice({
      name,
      initialState: initial[name],
      reducers: {},
      extraReducers: (b) => b.addCase(sync, (_, a) => a.payload[name]),
    }).reducer,
  ]),
);
const preferences = createSlice({
  name: "preferences",
  initialState: { dark: localStorage.theme === "dark", busy: false, error: "" },
  reducers: {
    toggle(s) {
      s.dark = !s.dark;
    },
    request(s, a) {
      Object.assign(s, a.payload);
    },
  },
});
export const store = configureStore({
  reducer: { ...slices, preferences: preferences.reducer },
});
export const refresh = () => store.dispatch(sync(snapshot()));
export const toggle = () => store.dispatch(preferences.actions.toggle());
export const useAuth = () => useSelector((s) => s.auth);
export const usePermission = (p) => hasPermission(useAuth().user, p);
export const selectNav = createSelector(
  (s) => s.auth.user,
  (u) => (u ? navigation(u) : []),
);
export async function run(name, args = [], done, message) {
  const set = (data) => store.dispatch(preferences.actions.request(data));
  set({ busy: true, error: "" });
  try {
    const result = await api[name](...args);
    refresh();
    done?.(result);
    if (message) toast.success(message);
  } catch (e) {
    refresh();
    set({ error: e.message });
    toast.error(e.message);
  } finally {
    set({ busy: false });
  }
}
