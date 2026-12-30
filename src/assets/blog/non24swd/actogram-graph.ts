import * as j from "@char/justin";

if (!ReadableStream.prototype[Symbol.asyncIterator])
  await import("./ihatesafari.ts");

interface MonthStart {
  row: number;
  date: Date;
}

interface Month extends MonthStart {
  days: number;
}

interface Graph {
  figure: HTMLElement;
  scroller: HTMLElement;
  resizeObserver: ResizeObserver;
}

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

const cutoffDate = Date.parse("2021-01-01T00:00:00Z");
const initialScrollDate = Date.parse("2024-01-01T00:00:00Z");
let start = cutoffDate;
const binSize = 5 * minute;
// we run each row to 30時 so that activity over midnight isn't split
const rowSpan = 30 * hour;
const sleepRange = [4 * hour, 16 * hour];

const binsPerDay = day / binSize;
const binsPerRow = rowSpan / binSize;

const minBinWidth = 0.5;
const rowHeight = 2;
const barHeight = rowHeight - 1;

const axisWidth = 56;
const axisHeight = 48;
const plotOverhang = 8;

async function loadTimestamps(): Promise<number[]> {
  const response = await fetch("/assets/blog/non24swd/actogram-bins.bin");
  if (!response.ok || !response.body)
    throw new Error("failed to fetch actogram bins");

  const timestamps: number[] = [];
  let minutes = 0;
  let delta = 0;
  let factor = 1;
  for await (const chunk of response.body.pipeThrough(
    new DecompressionStream("gzip"),
  )) {
    for (const byte of chunk) {
      delta += (byte & 0x7f) * factor;
      if (byte & 0x80) {
        factor *= 128;
        continue;
      }
      minutes += delta;
      timestamps.push(minutes * minute);
      delta = 0;
      factor = 1;
    }
  }
  if (factor !== 1) throw new Error("truncated minute delta");
  return timestamps.filter((timestamp) => timestamp >= cutoffDate);
}

const validateTimestamps = j.validation.compile(j.array(j.number));

async function loadUploadedTimestamps(file: File): Promise<number[]> {
  const { value: timestamps, errors } = validateTimestamps(
    JSON.parse(await file.text()),
  );
  if (errors) throw new Error("expected an array of numbers");
  return timestamps.sort((a, b) => a - b);
}

const bar = (x: number, y: number, width: number) =>
  `M${x} ${y}h${width}v${barHeight}h-${width}z`;

function activityLayers(
  timestamps: number[],
  days: number,
  months: Month[],
): string[] {
  const counts = new Uint32Array(days * binsPerDay);
  for (const timestamp of timestamps) {
    if (timestamp >= start) counts[Math.floor((timestamp - start) / binSize)]++;
  }
  const maxCount = counts.reduce((a, b) => Math.max(a, b));

  return months.map((month) => {
    const runsByCount = new Map<number, string[]>();
    for (let row = month.row; row < month.row + month.days; row++) {
      const bins = counts.subarray(
        row * binsPerDay,
        row * binsPerDay + binsPerRow,
      );
      for (let bin = 0; bin < bins.length; ) {
        const count = bins[bin];
        const first = bin++;
        while (bin < bins.length && bins[bin] === count) bin++;
        if (!count) continue;
        const runs = runsByCount.get(count) ?? [];
        runs.push(bar(first, row * rowHeight, bin - first));
        runsByCount.set(count, runs);
      }
    }

    let layer = "";
    for (const [count, runs] of runsByCount) {
      const intensity = Math.log(count) / Math.log(Math.max(2, maxCount));
      layer += `<path d="${runs.join("")}" fill="var(--actogram-activity)" fill-opacity="${0.1 + intensity * 0.9}"/>`;
    }
    return layer;
  });
}

function sleepLayers(
  timestamps: number[],
  days: number,
  months: Month[],
): string[] {
  const [minSleep, maxSleep] = sleepRange;
  const bars = Array.from({ length: days }, (): string[] => []);
  for (let i = 1; i < timestamps.length; i++) {
    const [asleep, awake] = [timestamps[i - 1], timestamps[i]];
    const duration = awake - asleep;
    if (duration < minSleep || duration > maxSleep || awake <= start) continue;

    const firstRow = Math.max(0, Math.floor((asleep - start) / day) - 1);
    const lastRow = Math.min(days - 1, Math.floor((awake - start) / day));
    for (let row = firstRow; row <= lastRow; row++) {
      const rowStart = start + row * day;
      const from = Math.max(asleep, rowStart);
      const to = Math.min(awake, rowStart + rowSpan);
      if (to > from) {
        bars[row].push(
          bar(
            (from - rowStart) / binSize,
            row * rowHeight,
            (to - from) / binSize,
          ),
        );
      }
    }
  }
  return months.map(
    ({ row, days }) =>
      `<path d="${bars
        .slice(row, row + days)
        .flat()
        .join("")}" fill="var(--actogram-sleep)"/>`,
  );
}

function firstsOfMonths(days: number): MonthStart[] {
  const rows: MonthStart[] = [];
  for (let row = 0; row < days; row++) {
    const date = new Date(start + row * day);
    if (date.getUTCDate() === 1) rows.push({ row, date });
  }
  return rows;
}

function gridLayer(month: Month, days: number): string {
  const top = month.row * rowHeight;
  const height = month.days * rowHeight;
  let lines = `M0 ${top}h${binsPerRow}`;
  if (month.row + month.days < days)
    lines += `M0 ${top + height}h${binsPerRow}`;
  for (let h = 0; h <= rowSpan / hour; h += 6)
    lines += `M${h * (hour / binSize)} ${top}v${height}`;

  return `<path d="${lines}" stroke="var(--fg-col-mute)" stroke-opacity="0.3" vector-effect="non-scaling-stroke"/>
    <path d="M${binsPerDay} ${top}v${height}" stroke="var(--fg-col-mute)" vector-effect="non-scaling-stroke"/>
    ${month.row + month.days === days ? `<rect x="${binsPerDay}" y="${days * rowHeight - rowHeight}" width="${binsPerRow - binsPerDay}" height="${rowHeight}" fill="var(--fg-col-mute)" fill-opacity="0.3"/>` : ""}`;
}

function monthLabels(days: number): string {
  let labels = "";
  for (const { row, date } of firstsOfMonths(days)) {
    const weight = date.getUTCMonth() === 0 ? ' font-weight="700"' : "";
    labels += `<text x="${axisWidth - 8}" y="${row * rowHeight + 11}" text-anchor="end"${weight}>${date.toISOString().slice(0, 7)}</text>`;
  }
  return labels;
}

function hourLabels(plotWidth: number): string {
  const hours = rowSpan / hour;
  // two-digit labels need ≈18px each
  const every = Math.ceil((18 * hours) / plotWidth);
  let labels = `<text x="${plotWidth / 2}" y="15" text-anchor="middle">time of day (UTC)</text>`;
  for (let h = 0; h <= hours; h += every) {
    labels += `<text x="${(h / hours) * plotWidth}" y="39" text-anchor="middle">${String(h % 24).padStart(2, "0")}</text>`;
  }
  return labels;
}

function render(timestamps: number[]): Graph {
  const latest = timestamps.at(-1);
  if (latest === undefined) throw new Error("no activity to graph");
  start = Date.UTC(new Date(timestamps[0]).getUTCFullYear(), 0, 1);
  const days = Math.floor((latest - start) / day) + 1;
  const plotHeight = days * rowHeight;
  const months: Month[] = firstsOfMonths(days).map((month, index, months) => ({
    ...month,
    days: (months[index + 1]?.row ?? days) - month.row,
  }));
  const activity = activityLayers(timestamps, days, months);
  const sleep = sleepLayers(timestamps, days, months);

  const figure = document.createElement("figure");
  figure.className = "actogram";
  figure.innerHTML = `
    <div class="actogram-scroller" tabindex="0" aria-label="Scrollable actogram"
        style="--actogram-height: ${plotHeight}px; --actogram-axis-width: ${axisWidth}px; --actogram-axis-height: ${axisHeight}px">
      <div class="actogram-corner"></div>
      <svg class="actogram-x-axis" aria-hidden="true" height="${axisHeight}"></svg>
      <svg class="actogram-y-axis" aria-hidden="true" width="${axisWidth}" height="${plotHeight}">${monthLabels(days)}</svg>
      <div class="actogram-plot" role="img" aria-label="Activity and possible sleep by date and time of day" style="margin-inline: ${plotOverhang}px">
        ${months
          .map(
            (month, index) => `
          <div class="actogram-month" style="height: ${month.days * rowHeight}px">
            <svg aria-hidden="true" width="100%" height="${month.days * rowHeight}"
                viewBox="0 ${month.row * rowHeight} ${binsPerRow} ${month.days * rowHeight}" preserveAspectRatio="none">
              ${sleep[index]}
              ${gridLayer(month, days)}
              ${activity[index]}
            </svg>
          </div>`,
          )
          .join("")}
      </div>
    </div>
    <figcaption>
      <span><i class="actogram-activity"></i>online activity</span>
      <span><i class="actogram-sleep"></i>possible sleep</span>
    </figcaption>`;

  const scroller = figure.querySelector<HTMLElement>(".actogram-scroller")!;
  const xAxis = figure.querySelector<SVGSVGElement>(".actogram-x-axis")!;
  const resizeObserver = new ResizeObserver(() => {
    const available = scroller.clientWidth - axisWidth - plotOverhang * 2;
    const plotWidth = Math.max(binsPerRow * minBinWidth, available);
    scroller.style.setProperty(
      "--actogram-width",
      `${plotWidth + plotOverhang * 2}px`,
    );
    xAxis.setAttribute("width", `${plotWidth + plotOverhang * 2}`);
    xAxis.setAttribute(
      "viewBox",
      `${-plotOverhang} 0 ${plotWidth + plotOverhang * 2} ${axisHeight}`,
    );
    xAxis.innerHTML = hourLabels(plotWidth);
  });
  resizeObserver.observe(scroller);

  return { figure, scroller, resizeObserver };
}

const graphContainer = document.querySelector<HTMLElement>("#non24swd-graph")!;
const loadButton = graphContainer.querySelector("button")!;
const fileInput =
  graphContainer.querySelector<HTMLInputElement>('input[type="file"]')!;
let graph: Graph | undefined;

async function showGraph(load: () => Promise<number[]>, scrollDate?: number) {
  loadObserver.disconnect();
  loadButton.hidden = false;
  loadButton.disabled = true;
  fileInput.disabled = true;
  loadButton.textContent = "loading…";
  delete graphContainer.dataset.error;
  try {
    const timestamps = await load();
    const nextGraph = render(timestamps);
    graph?.resizeObserver.disconnect();
    graph?.figure.remove();
    graph = nextGraph;
    const { figure, scroller } = graph;
    loadButton.before(figure);
    loadButton.hidden = true;
    if (scrollDate !== undefined)
      scroller.scrollTop = ((scrollDate - start) / day) * rowHeight;
  } catch (error) {
    console.error(error);
    loadButton.textContent = "try again";
    graphContainer.dataset.error = "sorry, the graph failed to load";
  } finally {
    loadButton.disabled = false;
    fileInput.disabled = false;
    fileInput.value = "";
  }
}

loadButton.addEventListener("click", () => {
  showGraph(loadTimestamps, initialScrollDate);
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) showGraph(() => loadUploadedTimestamps(file));
});

const loadObserver = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) showGraph(loadTimestamps, initialScrollDate);
});
loadObserver.observe(graphContainer);
