import { readFile } from "node:fs/promises"
import { resolve } from "node:path"

const file = resolve(process.cwd(), "lib/dashboard-data.ts")
const source = await readFile(file, "utf8")

const start = source.indexOf("export const GLOBAL_SECTORS")
const end = source.indexOf("export const ROTATION_CYCLES")
const slice = start >= 0 && end > start ? source.slice(start, end) : ""
const banned = ["SCB", "KASIKORN", "BBLAM", "PRINCIPAL", "UOB", "Thai mutual", "Thai fund proxy"]
const hits = banned.filter((needle) => slice.includes(needle))
const sectorCount = (slice.match(/sector:/g) || []).length

if (sectorCount !== 11) {
  throw new Error(`Expected 11 global sector rows, found ${sectorCount}`)
}

if (hits.length > 0) {
  throw new Error(`Banned references found in global sector source: ${hits.join(", ")}`)
}

console.log("Global sector validation passed.")
