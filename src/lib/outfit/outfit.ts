import { type BodyShape, DEFAULT_BODY } from "@/lib/body/shape";
import { fittedSpan } from "@/lib/clothing/fit";
import { CATEGORY_RANK, canTuck, findGarment } from "@/lib/clothing/garments";

/** One clothing item placed in the outfit. */
export type PlacedItem = {
  uid: string;
  garmentId: string;
  hidden: boolean;
  tucked: boolean;
  offsetX: number;
  offsetY: number;
  scale: number;
  /** Rotation in radians. */
  rotation: number;
};

export type OutfitState = {
  body: BodyShape;
  /** Drawing order: index 0 is drawn first, so the last item sits on top. */
  layers: PlacedItem[];
  selectedUid: string | null;
};

export type ItemTransform = Pick<PlacedItem, "offsetX" | "offsetY" | "scale" | "rotation">;

export const NO_TRANSFORM: ItemTransform = { offsetX: 0, offsetY: 0, scale: 1, rotation: 0 };

// A "discriminated union": every action has a `type`, and TypeScript narrows
// to the right fields inside each `case` of the reducer below.
export type OutfitAction =
  | { type: "add"; garmentId: string; uid: string }
  | { type: "remove"; uid: string }
  | { type: "move"; uid: string; direction: "up" | "down" }
  | { type: "toggleHidden"; uid: string }
  | { type: "toggleTucked"; uid: string }
  | { type: "select"; uid: string | null }
  | { type: "transform"; uid: string; changes: Partial<ItemTransform> }
  | { type: "resetTransform"; uid: string }
  | { type: "setBody"; changes: Partial<BodyShape> }
  | { type: "resetBody" };

export const INITIAL_OUTFIT: OutfitState = {
  body: DEFAULT_BODY,
  layers: [],
  selectedUid: null,
};

function rankOf(item: PlacedItem): number {
  const garment = findGarment(item.garmentId);
  return garment ? CATEGORY_RANK[garment.category] : 0;
}

/** Puts a new item above every item of the same or a lower category, so most outfits look right first time. */
export function insertByCategory(layers: PlacedItem[], item: PlacedItem): PlacedItem[] {
  const rank = rankOf(item);
  let index = 0;
  layers.forEach((existing, i) => {
    if (rankOf(existing) <= rank) index = i + 1;
  });
  return [...layers.slice(0, index), item, ...layers.slice(index)];
}

/** Moves an item one step towards the top ("up") or the bottom ("down") of the stack. */
export function moveLayer(layers: PlacedItem[], uid: string, direction: "up" | "down"): PlacedItem[] {
  const i = layers.findIndex((item) => item.uid === uid);
  const j = direction === "up" ? i + 1 : i - 1;
  if (i < 0 || j < 0 || j >= layers.length) return layers;
  const next = [...layers];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function updateItem(layers: PlacedItem[], uid: string, change: (item: PlacedItem) => PlacedItem) {
  return layers.map((item) => (item.uid === uid ? change(item) : item));
}

export function outfitReducer(state: OutfitState, action: OutfitAction): OutfitState {
  switch (action.type) {
    case "add": {
      const item: PlacedItem = {
        uid: action.uid,
        garmentId: action.garmentId,
        hidden: false,
        tucked: false,
        ...NO_TRANSFORM,
      };
      return { ...state, layers: insertByCategory(state.layers, item), selectedUid: item.uid };
    }
    case "remove":
      return {
        ...state,
        layers: state.layers.filter((item) => item.uid !== action.uid),
        selectedUid: state.selectedUid === action.uid ? null : state.selectedUid,
      };
    case "move":
      return { ...state, layers: moveLayer(state.layers, action.uid, action.direction) };
    case "toggleHidden":
      return { ...state, layers: updateItem(state.layers, action.uid, (i) => ({ ...i, hidden: !i.hidden })) };
    case "toggleTucked":
      return { ...state, layers: updateItem(state.layers, action.uid, (i) => ({ ...i, tucked: !i.tucked })) };
    case "select":
      return { ...state, selectedUid: action.uid };
    case "transform":
      return { ...state, layers: updateItem(state.layers, action.uid, (i) => ({ ...i, ...action.changes })) };
    case "resetTransform":
      return { ...state, layers: updateItem(state.layers, action.uid, (i) => ({ ...i, ...NO_TRANSFORM })) };
    case "setBody":
      return { ...state, body: { ...state.body, ...action.changes } };
    case "resetBody":
      return { ...state, body: DEFAULT_BODY };
  }
}

/**
 * For a tucked top, the height below which it is hidden: the top edge of the
 * nearest visible bottom (trousers or skirt) beneath it in the stack.
 * Returns null when the item isn't tucked or there is nothing to tuck into.
 */
export function tuckCutY(layers: PlacedItem[], index: number, body: BodyShape): number | null {
  const item = layers[index];
  const garment = item && findGarment(item.garmentId);
  if (!garment || !item.tucked || !canTuck(garment.category)) return null;

  for (let i = index - 1; i >= 0; i--) {
    const below = layers[i];
    const belowGarment = findGarment(below.garmentId);
    if (below.hidden || belowGarment?.category !== "bottom") continue;
    const span = fittedSpan(belowGarment.region, body);
    return span.centerY + (span.top - span.centerY) * below.scale + below.offsetY;
  }
  return null;
}
