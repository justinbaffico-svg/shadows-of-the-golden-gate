import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ITEM_EXAMINE_SPECS } from "../../data/examine/index.js";
import { ExamineFrame, type ExamineFrameProps } from "./ExamineOverlay.js";
import { INITIAL_VIEW, fitObject, type ExamineView } from "./examine-math.js";
import { FIXTURE_CUTOUT_SPEC, FIXTURE_SHEET_SPEC, fixtureBackDetail, fixtureFrontDetail } from "./examine-fixtures.js";

/**
 * Check E3 and the keyboard / touch half of E7. The repo has no jsdom, so the overlay is
 * rendered to static markup: `ExamineFrame` is a pure function of the view, and its tab order
 * is the document order of its enabled buttons (details only exist while discoverable).
 */

function render(overrides: Partial<ExamineFrameProps> & { view: ExamineView }): string {
  const spec = overrides.spec ?? FIXTURE_SHEET_SPEC;
  const props: ExamineFrameProps = {
    spec,
    title: "Sample",
    object: fitObject(spec.shape, spec.sizeCm, { w: 1280, h: 520 }),
    art: { front: spec.front.src, ...(spec.back ? { back: spec.back.src } : {}) },
    resolve: (text) => text,
    amateur: true,
    readIds: new Set(),
    conditionPasses: () => true,
    caption: null,
    hint: "",
    ...overrides,
  };
  return renderToStaticMarkup(<ExamineFrame {...props} />);
}

/** Tab order: enabled buttons and positive tabindex elements, in document order. */
function tabOrder(markup: string): string[] {
  const order: string[] = [];
  for (const match of markup.matchAll(/<button\b([^>]*)>/g)) {
    const attributes = match[1] ?? "";
    if (/\sdisabled(=""|\s|$)/.test(attributes) || /tabindex="-1"/.test(attributes)) continue;
    const detail = /data-detail-id="([^"]+)"/.exec(attributes)?.[1];
    const label = /aria-label="([^"]+)"/.exec(attributes)?.[1];
    order.push(detail ?? label ?? "button");
  }
  return order;
}

describe("ExamineOverlay (check E3)", () => {
  for (const spec of [FIXTURE_SHEET_SPEC, FIXTURE_CUTOUT_SPEC]) {
    const front = fixtureFrontDetail(spec).detailId;
    const back = fixtureBackDetail(spec).detailId;
    it(`${spec.shape}: the back detail at minZoom 2 is out of the tab order at zoom 1 front, and in it at zoom 2 back`, () => {
      const atFront = tabOrder(render({ spec, view: INITIAL_VIEW }));
      expect(atFront).toContain(front);
      expect(atFront).not.toContain(back);

      const backZoom1 = tabOrder(render({ spec, view: { ...INITIAL_VIEW, yawDeg: 180 } }));
      expect(backZoom1).not.toContain(back);
      expect(backZoom1).not.toContain(front);

      const backZoom2 = tabOrder(render({ spec, view: { ...INITIAL_VIEW, yawDeg: 180, zoom: 2 } }));
      expect(backZoom2).toContain(back);
      expect(backZoom2).not.toContain(front);
      // Details come before the control bar, so Tab reaches them first.
      expect(backZoom2.indexOf(back)).toBeLessThan(backZoom2.indexOf("Zoom in"));
    });
  }

  it("a detail whose condition fails is never in the tab order", () => {
    const order = tabOrder(render({ view: INITIAL_VIEW, conditionPasses: () => false }));
    expect(order.some((entry) => entry.includes("fixture"))).toBe(false);
  });

  it("Amateur shows the glint on unread details only; Master Sleuth never does", () => {
    const front = fixtureFrontDetail(FIXTURE_SHEET_SPEC).detailId;
    expect(render({ view: INITIAL_VIEW })).toContain('data-glint="true"');
    expect(render({ view: INITIAL_VIEW, readIds: new Set([front]) })).not.toContain('data-glint="true"');
    expect(render({ view: INITIAL_VIEW, amateur: false })).not.toContain('data-glint="true"');
  });

  it("the read caption is shown in a live status strip", () => {
    const markup = render({ view: INITIAL_VIEW, caption: "Read me." });
    expect(markup).toMatch(/role="status" aria-live="polite"[^>]*>Read me\.</);
  });
});

describe("ExamineOverlay controls (check E7, markup half)", () => {
  it("Flip, Reset, Close and both zoom buttons are real buttons reachable in tab order", () => {
    const zoomed = tabOrder(render({ view: { ...INITIAL_VIEW, zoom: 2 } }));
    expect(zoomed).toEqual(expect.arrayContaining(["Zoom out", "Zoom in", "button"]));
    const markup = render({ view: INITIAL_VIEW });
    for (const label of [">Flip<", ">Reset<", ">Close<"]) expect(markup).toContain(label);
    // Zoom out is disabled at zoom 1 and Zoom in at max zoom; every other control stays enabled.
    expect(tabOrder(markup)).not.toContain("Zoom out");
    expect(tabOrder(render({ view: { ...INITIAL_VIEW, zoom: 3 } }))).not.toContain("Zoom in");
  });

  it("every control uses the 44 px touch class", () => {
    const markup = render({ view: INITIAL_VIEW });
    const controls = [...markup.matchAll(/<button\b[^>]*class="([^"]*)"/g)].map((match) => match[1] ?? "");
    const bar = controls.filter((cls) => cls.includes("nd-btn"));
    expect(bar).toHaveLength(5);
    for (const cls of bar) expect(cls).toContain("nd-examine__btn");
  });

  it("an item with no art renders the sigil card on the front and a mirrored card as its blank back", () => {
    const spec = ITEM_EXAMINE_SPECS.item_artifact_bastion_ring;
    const markup = render({
      spec,
      view: INITIAL_VIEW,
      art: {},
      fallback: { sigil: "TA", color: "#8a6a1c", label: "The Bastion Ring" },
    });
    expect(markup).toContain('class="nd-examine__card"');
    expect(markup).toContain('role="img" aria-label="The Bastion Ring"');
    expect(markup).toContain("nd-examine__silhouette");
    expect(markup).not.toContain("<img");
  });

  it("a sheet draws four edge faces; a cutout draws none", () => {
    expect(render({ view: INITIAL_VIEW }).match(/nd-examine__edge/g)).toHaveLength(4);
    expect(render({ spec: FIXTURE_CUTOUT_SPEC, view: INITIAL_VIEW }).match(/nd-examine__edge/g)).toBeNull();
  });
});
