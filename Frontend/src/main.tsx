import { createRoot } from "react-dom/client";
import "./index.css";
import "./styles/institutional-navy.css";
import "./styles/competition.css";
import { router } from "./routes/routes.tsx";
import { RouterProvider } from "react-router-dom";
import { startSessionExpiry } from "./services/authSession";

const stopSessionExpiry = startSessionExpiry();
import.meta.hot?.dispose(stopSessionExpiry);

createRoot(document.getElementById("root")!).render(
	<RouterProvider router={router} />
);
