import "@fontsource-variable/geist";
import { createRoot } from "react-dom/client";
import { Provider, useSelector } from "react-redux";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { TooltipProvider } from "./components/ui/tooltip";
import { Toaster } from "./components/ui/sonner";
import { store } from "./app/store";
import App from "./App";
import "./index.css";
import "./theme.css";
const router = createBrowserRouter([{ path: "*", element: <App /> }]);
function Root() {
  const dark = useSelector((s) => s.preferences.dark);
  return (
    <TooltipProvider>
      <RouterProvider router={router} />
      <Toaster theme={dark ? "dark" : "light"} />
    </TooltipProvider>
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <Root />
  </Provider>,
);
