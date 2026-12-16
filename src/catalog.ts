import chicken from "../chicken.glb?url";
import tree from "../Resources/Tre/base_basic_shaded.glb?url";
import bush from "../Resources/Flowering Bush Web.glb?url";
import rock from "../Resources/Rock/base_basic_shaded.glb?url";
import truck from "../Resources/Chicken Delivery Truck Web.glb?url";
import log from "../Resources/Log/base_basic_shaded.glb?url";
import coin from "../Resources/Star Coin Web.glb?url";
export const modelUrls: Record<string, string> = Object.fromEntries(
  Object.entries({ chicken, tree, bush, rock, truck, log, coin }).map(
    ([role, url]) => ["studio." + role, url],
  ),
);
const pictures = import.meta.glob<string>("./thumbnails/*.{jpg,png}", {
  eager: true, query: "?url", import: "default",
});
export const thumbnails = Object.fromEntries(
  Object.entries(pictures).map(([path,url]) => ["studio."+path.split("/").pop()!.replace(/\.(jpg|png)$/, ""),url]),
);
