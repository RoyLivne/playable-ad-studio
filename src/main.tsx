import { createRoot } from "react-dom/client";
import App from "./App";
import { PlayablePreview } from "./PlayablePreview";
import { fresh } from "./project";
import "./studio.css";

const view = new URLSearchParams(location.search).get("view");
const demo = view === "demo" || (!view && import.meta.env.BASE_URL === "/playable-ad-studio/");
if (demo) document.title = "Meadow Crossing · Playable Studio";
createRoot(document.getElementById("root")!).render(
  demo ? (
    <main className="demo">
      <PlayablePreview project={fresh()} error={console.error} />
    </main>
  ) : <App />,
);
