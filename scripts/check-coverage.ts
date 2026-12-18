// Count covered source lines, so file sizes determine their contribution.
const trace = await Bun.file("output/coverage/lcov.info").text();
const lines = Array.from(trace.matchAll(/^DA:\d+,(\d+)/gm));
const covered = lines.filter((line) => Number(line[1]) > 0).length;
const pct = (100 * covered) / lines.length;
console.log("TOTAL " + pct.toFixed(2) + "%");
if (!lines.length || pct < 60) throw new Error("Line coverage is below 60%");
