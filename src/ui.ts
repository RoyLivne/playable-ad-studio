import type { GameRun } from "./runtime";
export const images = [
  "arrow.png",
  "button_blue.png",
  "button_gold.png",
  "button_green.png",
  "chest_closed.png",
  "chest_open.png",
  "coin_counter.png",
  "coin_icon.png",
  "coin_pile.png",
  "coin_stack.png",
  "confetti_small.png",
  "crown.png",
  "exclamation.png",
  "finish_flag.png",
  "fx_coin_trail.png",
  "fx_confetti.png",
  "fx_confetti_small.png",
  "fx_dizzy_stars.png",
  "fx_dust.png",
  "fx_glow.png",
  "fx_shadow.png",
  "fx_sparkles.png",
  "fx_splash.png",
  "gem.png",
  "hud_blank.png",
  "menu_button.png",
  "pause_button.png",
  "popup_landscape.png",
  "popup_portrait.png",
  "popup_reward.png",
  "progress_fill.png",
  "progress_track.png",
  "reward_label.png",
  "reward_stars_label.png",
  "ribbon_blue.png",
  "ribbon_red.png",
  "star.png",
  "three_stars.png",
  "tutorial_bubble.png",
  "tutorial_hand.png",
  "tutorial_rays.png",
  "tutorial_tap.png",
];
export const screens = ["Gameplay", "Victory", "Failure"] as const;
export type Screen = (typeof screens)[number];

export type ElementConfig = {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
  scale: number;
  visible: boolean;
  image: string;
  fontSize: number;
};

function part(
  screen: Screen,
  id: string,
  name: string,
  image: string,
  x: number,
  y: number,
  width: number,
  text = "",
  fontSize = 20,
  color = "#ffffff",
) {
  return {
    screen,
    name,
    width,
    defaults: {
      id,
      image: image ? image + ".png" : "",
      x,
      y,
      text,
      fontSize,
      color,
      scale: 1,
      visible: true,
    },
  };
}

// Coordinates are portrait percentages. Type is measured at a 360px design width.
// Transient effects are anchored to the projected player, with (50, 65) as the editor origin.
export const parts = [
  part(
    "Gameplay",
    "coins",
    "Coin counter",
    "coin_counter",
    17,
    6,
    29,
    "{coins}",
    22,
  ),
  part("Gameplay", "track", "Progress track", "progress_track", 55, 6, 41),
  part("Gameplay", "fill", "Progress fill", "progress_fill", 55, 6, 38),
  part(
    "Gameplay",
    "progress",
    "Progress text",
    "",
    55,
    6,
    38,
    "{progress}%",
    14,
  ),
  part("Gameplay", "flag", "Finish flag", "finish_flag", 77, 5.5, 10),
  part("Gameplay", "pause", "Pause button", "pause_button", 91.5, 6, 12),
  part("Gameplay", "hand", "Tutorial hand", "tutorial_hand", 43, 77, 17),
  part("Gameplay", "hint", "Tutorial prompt", "", 50, 86, 85, "Tap to hop", 26),
  part(
    "Gameplay",
    "resume",
    "Resume button",
    "button_blue",
    50,
    50,
    60,
    "Resume",
    24,
  ),
  part("Gameplay", "logo", "Game logo", "", 50, 15, 75, "", 26),
  part("Gameplay", "dust", "Landing dust", "fx_dust", 50, 65, 19),
  part("Gameplay", "splash", "Water splash", "fx_splash", 50, 63, 35),
  part("Gameplay", "sparkles", "Coin sparkles", "fx_sparkles", 50, 60, 24),
  part("Gameplay", "trail", "Coin trail", "fx_coin_trail", 50, 62, 22),
  part(
    "Gameplay",
    "score",
    "Floating score",
    "",
    50,
    56,
    28,
    "+{delta}",
    26,
    "#fff474",
  ),

  part("Victory", "confetti", "Victory confetti", "fx_confetti", 50, 31, 106),
  part("Victory", "winPanel", "Victory frame", "popup_portrait", 50, 50, 74),
  part("Victory", "glow", "Reward glow", "fx_glow", 50, 43, 67),
  part("Victory", "chest", "Open chest", "chest_open", 50, 43, 43),
  part(
    "Victory",
    "reward",
    "Reward label",
    "reward_label",
    50,
    60,
    55,
    "{coins} COINS",
    21,
    "#783906",
  ),
  part(
    "Victory",
    "bonus",
    "Bonus reward",
    "",
    50,
    68,
    60,
    "BONUS +{bonus}",
    23,
    "#ffeb65",
  ),
  part(
    "Victory",
    "play",
    "Play Now button",
    "button_green",
    50,
    76,
    60,
    "Play Now",
    23,
  ),
  part("Victory", "crown", "Crown", "crown", 50, 14, 31),
  part(
    "Victory",
    "winTitle",
    "Victory ribbon",
    "ribbon_blue",
    50,
    23,
    90,
    "LEVEL COMPLETE!",
    23,
  ),

  part("Failure", "failPanel", "Failure frame", "popup_portrait", 50, 50, 74),
  part(
    "Failure",
    "failTitle",
    "Failure ribbon",
    "ribbon_red",
    50,
    22,
    90,
    "OH NO!",
    38,
  ),
  part("Failure", "stars", "Dizzy stars", "fx_dizzy_stars", 50, 43, 52),
  part("Failure", "reason", "Failure message", "", 50, 59, 65, "{reason}", 22),
  part(
    "Failure",
    "retry",
    "Retry button",
    "button_blue",
    50,
    72,
    60,
    "Retry",
    26,
  ),
];
export const effects = ["dust", "splash", "sparkles", "trail", "score"];
export const defaultUI = (): ElementConfig[] =>
  parts.map((p) => ({ ...p.defaults }));

// Upgrade the original six slots, retaining edits while replacing sample values.
export function migrateUI(ui: ElementConfig[]) {
  const result = defaultUI();
  if (ui.length !== 6)
    return result.map((d) => ({ ...d, ...ui.find((e) => e.id === d.id) }));
  const ids = ["logo", "coins", "progress", "hint", "play", "winTitle"];
  const texts = [
    "Meadow crossing",
    "012",
    "40%",
    "Tap to hop",
    "Play now",
    "Thanks for playing",
  ];
  ui.forEach((old, i) => {
    const item = result.find((d) => d.id === ids[i])!;
    if (old.x !== [50, 20, 68, 50, 50, 50][i]) item.x = old.x;
    if (old.y !== [12, 23, 23, 68, 85, 49][i]) item.y = old.y;
    if (old.image) item.image = old.image;
    if (old.text !== texts[i]) item.text = old.text;
    if (i !== 5) item.visible = old.visible;
    item.scale = Math.max(0.01, old.scale);
    item.color = old.color;
  });
  return result;
}
export function formatText(
  text: string,
  values: Record<string, string | number>,
) {
  return text.replace(/\{(coins|progress|bonus|delta|reason)\}/g, (_, key) =>
    String(values[key]),
  );
}
export function destination(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {}
}

export function feedbackItems(run: GameRun, landed: boolean, delta: number) {
  const items: string[] = [];
  if (run.phase === "water" || run.phase === "sweptAway") items.push("splash");
  else if (
    landed &&
    run.phase !== "hit" &&
    run.project.lanes[run.row].type !== "River"
  )
    items.push("dust");
  if (delta > 0) items.push("sparkles", "score", "trail");
  return items;
}
