import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

/**
 * A missing face image must fall back to the generated face, never leave the browser's
 * broken-image icon. The repo has no DOM, so `useState` is replaced by a tiny per-call-order
 * cell store: `FaceContent` is called directly, the real `onError` prop on its <img> is fired,
 * and it is rendered again with the state the handler set.
 */
const cells: unknown[] = [];
let cursor = 0;
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in cells)) cells[index] = typeof initial === "function" ? (initial as () => unknown)() : initial;
      return [cells[index], (next: unknown) => void (cells[index] = next)];
    },
  };
});

const { ExamineFrame } = await import("./ExamineOverlay.js");
const { DOCUMENT_EXAMINE_SPECS, ITEM_EXAMINE_SPECS } = await import("../../data/examine/index.js");
const { INITIAL_VIEW, fitObject } = await import("./examine-math.js");
type Props = Parameters<typeof ExamineFrame>[0];
type Spec = Props["spec"];

const BAD = "/assets/does-not-exist/bad.webp";

function isElement(node: ReactNode): node is ReactElement<Record<string, unknown>> {
  return typeof node === "object" && node !== null && "props" in node;
}

/** Depth-first search of an element tree, expanding function components with no hooks of their own. */
function find(node: ReactNode, match: (element: ReactElement<Record<string, unknown>>) => boolean, out: ReactElement<Record<string, unknown>>[] = []) {
  if (Array.isArray(node)) node.forEach((child) => find(child, match, out));
  else if (isElement(node)) {
    if (match(node)) out.push(node);
    find(node.props.children as ReactNode, match, out);
  }
  return out;
}

function frameProps(spec: Spec, art: Props["art"], fallback?: Props["fallback"]): Props {
  return {
    spec,
    title: "Sample",
    view: { ...INITIAL_VIEW, yawDeg: 180 },
    object: fitObject(spec.shape, spec.sizeCm, { w: 1280, h: 520 }),
    art,
    ...(fallback ? { fallback } : {}),
    resolve: (text: string) => text,
    amateur: true,
    readIds: new Set<string>(),
    conditionPasses: () => true,
    caption: null,
    hint: "",
  };
}

/** Render the back `FaceContent` of a frame: returns its element tree and a re-render function. */
function backFace(props: Props) {
  cells.length = 0;
  const frame = ExamineFrame(props) as ReactElement;
  const [element] = find(frame, (el) => typeof el.type === "function" && el.type.name === "FaceContent" && el.props.side === "back");
  if (!element) throw new Error("no back FaceContent");
  const component = element.type as (p: unknown) => ReactElement;
  const render = () => {
    cursor = 0;
    return component(element.props);
  };
  return { render };
}

const imgs = (tree: ReactElement) => find(tree, (el) => el.type === "img");
const hasClass = (tree: ReactElement, name: string) => find(tree, (el) => typeof el.props.className === "string" && el.props.className.includes(name)).length > 0;

describe("ExamineOverlay face image fallback", () => {
  it("document back: a failed image falls through to the blank sheet and no <img> remains", () => {
    const base = DOCUMENT_EXAMINE_SPECS.doc_1907_golden_gate_oracle_patent;
    expect(base?.back).toBeDefined();
    const spec = { ...base, back: { ...base!.back!, src: BAD } } as Spec;
    const { render } = backFace(frameProps(spec, { front: spec.front.src, back: BAD }));

    const before = render();
    const [img] = imgs(before);
    expect(img?.props.src).toBe(BAD);
    expect(spec.shape).toBe("sheet");

    (img!.props.onError as () => void)();

    const after = render();
    expect(imgs(after)).toHaveLength(0);
    expect(hasClass(after, "nd-examine__blank")).toBe(true);
  });

  it("item back: a failed image falls through to the front silhouette, and a failed silhouette to the mirrored card", () => {
    const base = ITEM_EXAMINE_SPECS.item_artifact_bastion_ring;
    expect(base.back).toBeDefined();
    expect(base.shape).toBe("cutout");
    const spec = { ...base, back: { ...base.back!, src: BAD } } as Spec;
    const card = { sigil: "TA", color: "#8a6a1c", label: "The Bastion Ring" };
    const { render } = backFace(frameProps(spec, { front: "/assets/does-not-exist/front.webp", back: BAD }, card));

    const [back] = imgs(render());
    expect(back?.props.src).toBe(BAD);
    (back!.props.onError as () => void)();

    const silhouette = imgs(render());
    expect(silhouette).toHaveLength(1);
    expect(String(silhouette[0]!.props.className)).toContain("nd-examine__img--silhouette");
    expect(silhouette[0]!.props.src).not.toBe(BAD);

    (silhouette[0]!.props.onError as () => void)();

    const after = render();
    expect(imgs(after)).toHaveLength(0);
    expect(hasClass(after, "nd-examine__silhouette")).toBe(true);
  });
});
