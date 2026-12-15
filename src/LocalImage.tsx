import { useState, useEffect } from "react";
import { fileFor } from "./assets";
export function LocalImage({ id }: { id: string }) {
  const [url, set] = useState("");
  useEffect(() => {
    let active = true,
      u = "";
    set("");
    fileFor(id)
      .then((file) => {
        if (active) {
          u = URL.createObjectURL(file);
          set(u);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);
  return url ? <img src={url} alt="" /> : null;
}
