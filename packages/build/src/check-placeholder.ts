import { getBuildPlaceholderSummary } from "./index.js";

const summary = getBuildPlaceholderSummary();
console.log(`[build] ${summary.status}: ${summary.message}`);
