/**
 * Tile retained browser stills. Use journal names without the .json suffix.
 * --pack replaces raw stills with a sheet and tile reference in the journal.
 * Standalone stills cited by findings.md stay at full resolution.
 */
import { chromium } from "playwright";
import { readFile, unlink, writeFile } from "node:fs/promises";

const dir = "docs/qa/playthrough";
const pack = process.argv.includes("--pack");
const names = process.argv.slice(2).filter(arg => arg !== "--pack");
const findings = pack ? await readFile(dir + "/findings.md", "utf8") : "";
const cited = new Set([...findings.matchAll(/\((captures\/[^)]+\.webp)\)/g)].map(match => match[1]));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const name of names) {
    const journalPath = dir + "/" + name + ".json";
    const journal = JSON.parse(await readFile(journalPath, "utf8"));
    if (journal.events.some(event => event.tile !== undefined)) continue;
    const pages = [];
    const compacted = new Set();
    for (let i = 0; i < journal.events.length; i += 24) {
      const slice = journal.events.slice(i, i + 24);
      const tiles = await Promise.all(slice.map(async (event, index) => ({
        number: String(i + index + 1).padStart(3, "0"),
        caption: event.kind + " " + event.id,
        src: "data:image/webp;base64," + (await readFile(dir + "/" + event.file)).toString("base64"),
      })));
      const data = await page.evaluate(async ({ tiles, mobile }) => {
        const canvas = document.createElement("canvas");
        const cols = mobile ? 6 : 4;
        const width = mobile ? 158 : 300;
        const height = mobile ? 342 : 187;
        const caption = 30;
        canvas.width = cols * width;
        canvas.height = Math.ceil(tiles.length / cols) * (height + caption);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#111820";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = "11px monospace";
        await Promise.all(tiles.map(async ({ src, number, caption: title }, index) => {
          const image = new Image();
          image.src = src;
          await image.decode();
          const x = index % cols * width;
          const y = Math.floor(index / cols) * (height + caption);
          const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
          const drawWidth = image.naturalWidth * scale;
          const drawHeight = image.naturalHeight * scale;
          ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
          ctx.fillStyle = "#fff";
          ctx.fillText(number + " " + title.slice(0, mobile ? 19 : 39), x + 4, y + height + 12);
          ctx.fillText(title.slice(mobile ? 19 : 39, mobile ? 41 : 83), x + 4, y + height + 24);
        }));
        return canvas.toDataURL("image/webp", 0.78).split(",")[1];
      }, { tiles, mobile: journal.viewport ? journal.viewport.width < journal.viewport.height : journal.run.startsWith("mobile") });
      const file = "captures/sheet-" + name + "-" + (pages.length + 1) + ".webp";
      await writeFile(dir + "/" + file, Buffer.from(data, "base64"));
      pages.push(file);
      if (pack) {
        for (const [index, event] of slice.entries()) {
          if (cited.has(event.file) || event.kind === "credits") continue;
          compacted.add(event.file);
          event.file = file;
          event.tile = i + index + 1;
        }
      }
    }
    if (pack) {
      const json = JSON.stringify(journal, null, 2).replaceAll(String.fromCharCode(8212), "\\u2014");
      await writeFile(journalPath, json + "\n");
      for (const file of compacted) await unlink(dir + "/" + file);
    }
    console.log(name + ": " + pages.join(", "));
  }
} finally {
  await browser.close();
}
