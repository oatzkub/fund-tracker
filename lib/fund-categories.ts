// ============================================================
// Morningstar-style Category Mapping for Thai Mutual Funds
// Source: SEC Thailand + Morningstar Thailand classifications
// ============================================================

export type MorningstarCategory =
  | "EQ-TH"       // Thai Equity
  | "EQ-GLOB"     // Global Equity
  | "EQ-ASIA"     // Asia Equity
  | "EQ-US"       // US Equity
  | "EQ-CHINA"    // China Equity
  | "EQ-TECH"     // Technology Sector
  | "EQ-HEALTH"   // Healthcare Sector
  | "EQ-ENERGY"   // Energy Sector
  | "EQ-FIN"      // Financial Sector
  | "FI-TH"       // Thai Fixed Income
  | "FI-GLOB"     // Global Fixed Income
  | "MONEY-MKT"   // Money Market
  | "MIXED"       // Mixed/Balanced
  | "GOLD"        // Gold
  | "REIT-TH"     // Thai REITs/Property
  | "REIT-GLOB"   // Global REITs
  | "COMMODITY"   // Commodities
  | "ALT"         // Alternative

export interface FundCategory {
  id: MorningstarCategory
  nameTH: string
  nameEN: string
  color: string
  icon: string
}

export interface FundMapping {
  symbol: string      // SEC fund abbreviation
  nameTH: string
  nameEN?: string
  category: MorningstarCategory
  amc: string         // Asset Management Company
}

export const CATEGORIES: Record<MorningstarCategory, FundCategory> = {
  "EQ-TH":     { id: "EQ-TH",     nameTH: "หุ้นไทย",           nameEN: "Thai Equity",        color: "#00e5a0", icon: "🇹🇭" },
  "EQ-GLOB":   { id: "EQ-GLOB",   nameTH: "หุ้นโลก",            nameEN: "Global Equity",       color: "#38bdf8", icon: "🌍" },
  "EQ-ASIA":   { id: "EQ-ASIA",   nameTH: "หุ้นเอเชีย",         nameEN: "Asia Equity",         color: "#a78bfa", icon: "🌏" },
  "EQ-US":     { id: "EQ-US",     nameTH: "หุ้นสหรัฐ",          nameEN: "US Equity",           color: "#60a5fa", icon: "🇺🇸" },
  "EQ-CHINA":  { id: "EQ-CHINA",  nameTH: "หุ้นจีน",            nameEN: "China Equity",        color: "#f87171", icon: "🇨🇳" },
  "EQ-TECH":   { id: "EQ-TECH",   nameTH: "เทคโนโลยี",          nameEN: "Technology",          color: "#c084fc", icon: "💻" },
  "EQ-HEALTH": { id: "EQ-HEALTH", nameTH: "สุขภาพ",             nameEN: "Healthcare",          color: "#34d399", icon: "🏥" },
  "EQ-ENERGY": { id: "EQ-ENERGY", nameTH: "พลังงาน",            nameEN: "Energy",              color: "#fb923c", icon: "⚡" },
  "EQ-FIN":    { id: "EQ-FIN",    nameTH: "การเงิน",            nameEN: "Financial",           color: "#fbbf24", icon: "🏦" },
  "FI-TH":     { id: "FI-TH",     nameTH: "ตราสารหนี้ไทย",      nameEN: "Thai Fixed Income",   color: "#94a3b8", icon: "📊" },
  "FI-GLOB":   { id: "FI-GLOB",   nameTH: "ตราสารหนี้โลก",      nameEN: "Global Fixed Income", color: "#7dd3fc", icon: "🌐" },
  "MONEY-MKT": { id: "MONEY-MKT", nameTH: "ตลาดเงิน",           nameEN: "Money Market",        color: "#d1d5db", icon: "💵" },
  "MIXED":     { id: "MIXED",     nameTH: "ผสม",               nameEN: "Mixed/Balanced",       color: "#e879f9", icon: "⚖️" },
  "GOLD":      { id: "GOLD",      nameTH: "ทองคำ",              nameEN: "Gold",                color: "#eab308", icon: "🥇" },
  "REIT-TH":   { id: "REIT-TH",   nameTH: "อสังหาริมทรัพย์ไทย", nameEN: "Thai REITs",          color: "#f472b6", icon: "🏢" },
  "REIT-GLOB": { id: "REIT-GLOB", nameTH: "อสังหาริมทรัพย์โลก", nameEN: "Global REITs",        color: "#fb7185", icon: "🏗️" },
  "COMMODITY": { id: "COMMODITY", nameTH: "สินค้าโภคภัณฑ์",     nameEN: "Commodities",         color: "#78716c", icon: "🛢️" },
  "ALT":       { id: "ALT",       nameTH: "ทางเลือก",           nameEN: "Alternative",         color: "#6366f1", icon: "🔮" },
}

// Popular Thai mutual funds mapped to Morningstar-style categories
// Symbol = SEC abbreviation used in SEC Thailand API
export const FUND_MAPPINGS: FundMapping[] = [
  // ===== Thai Equity =====
  { symbol: "SCBSET",      nameTH: "SCB SET",                 category: "EQ-TH",     amc: "SCB" },
  { symbol: "KFSDIV",      nameTH: "KF-SDIV",                 category: "EQ-TH",     amc: "KASIKORN" },
  { symbol: "TMBSET50",    nameTH: "TMB SET50",               category: "EQ-TH",     amc: "TMB" },
  { symbol: "BBLAM-SET",   nameTH: "BBLAM SET",               category: "EQ-TH",     amc: "BBLAM" },
  { symbol: "UOBSET",      nameTH: "UOB SET",                 category: "EQ-TH",     amc: "UOB" },
  { symbol: "PRINCIPAL-TSET50", nameTH: "Principal TSET50",   category: "EQ-TH",     amc: "PRINCIPAL" },

  // ===== Global Equity =====
  { symbol: "SCBDSTAR",    nameTH: "SCB Developed Markets",   category: "EQ-GLOB",   amc: "SCB" },
  { symbol: "KFGDIV",      nameTH: "KF Global Dividend",      category: "EQ-GLOB",   amc: "KASIKORN" },
  { symbol: "BBLAM-NRGF",  nameTH: "BBLAM Global",            category: "EQ-GLOB",   amc: "BBLAM" },
  { symbol: "TMBGQG",      nameTH: "TMB Global Quality",      category: "EQ-GLOB",   amc: "TMB" },
  { symbol: "KFHCARE-A",   nameTH: "KF Health Care",          category: "EQ-GLOB",   amc: "KASIKORN" },

  // ===== US Equity =====
  { symbol: "SCBKEQTG",    nameTH: "SCB Kepler US",           category: "EQ-US",     amc: "SCB" },
  { symbol: "KFUS-A",      nameTH: "KF-US-A",                 category: "EQ-US",     amc: "KASIKORN" },
  { symbol: "BBLAM-USEQUITY", nameTH: "BBLAM US Equity",      category: "EQ-US",     amc: "BBLAM" },
  { symbol: "TMBUSSM",     nameTH: "TMB US Small Mid",        category: "EQ-US",     amc: "TMB" },
  { symbol: "PRINCIPAL-USA", nameTH: "Principal US Equity",   category: "EQ-US",     amc: "PRINCIPAL" },
  { symbol: "ONE-UWE",     nameTH: "ONE US Equity",           category: "EQ-US",     amc: "ONE" },

  // ===== Asia Equity =====
  { symbol: "SCBAPAC",     nameTH: "SCB Asia Pacific",        category: "EQ-ASIA",   amc: "SCB" },
  { symbol: "KFAPAC-A",    nameTH: "KF Asia Pacific",         category: "EQ-ASIA",   amc: "KASIKORN" },
  { symbol: "PHATRA-ASEAN",nameTH: "Phatra ASEAN",            category: "EQ-ASIA",   amc: "PHATRA" },

  // ===== China Equity =====
  { symbol: "SCBCHA",      nameTH: "SCB China",               category: "EQ-CHINA",  amc: "SCB" },
  { symbol: "KFCHINA-A",   nameTH: "KF-CHINA-A",              category: "EQ-CHINA",  amc: "KASIKORN" },
  { symbol: "BBLAM-CHENGDM",nameTH:"BBLAM China Equity",      category: "EQ-CHINA",  amc: "BBLAM" },

  // ===== Technology =====
  { symbol: "SCBDIGI",     nameTH: "SCB Digital",             category: "EQ-TECH",   amc: "SCB" },
  { symbol: "KFTECHRMF",   nameTH: "KF Tech RMF",             category: "EQ-TECH",   amc: "KASIKORN" },
  { symbol: "BBLAM-TECHINNO",nameTH:"BBLAM Tech Innovation",  category: "EQ-TECH",   amc: "BBLAM" },
  { symbol: "PRINCIPAL-VNEQ",nameTH:"Principal VNEQ Tech",    category: "EQ-TECH",   amc: "PRINCIPAL" },
  { symbol: "TMBGTECH",    nameTH: "TMB Global Tech",         category: "EQ-TECH",   amc: "TMB" },
  { symbol: "ONE-TECH",    nameTH: "ONE Technology",          category: "EQ-TECH",   amc: "ONE" },

  // ===== Healthcare =====
  { symbol: "KFHCARE-A",   nameTH: "KF Health Care A",        category: "EQ-HEALTH", amc: "KASIKORN" },
  { symbol: "BBLAM-HLTH",  nameTH: "BBLAM Health",            category: "EQ-HEALTH", amc: "BBLAM" },
  { symbol: "PRINCIPAL-HEALTHCARE",nameTH:"Principal HC",     category: "EQ-HEALTH", amc: "PRINCIPAL" },

  // ===== Energy =====
  { symbol: "SCBOILF",     nameTH: "SCB Oil Fund",            category: "EQ-ENERGY", amc: "SCB" },
  { symbol: "KFOIL-A",     nameTH: "KF Oil A",                category: "EQ-ENERGY", amc: "KASIKORN" },

  // ===== Gold =====
  { symbol: "SCBGOLD",     nameTH: "SCB Gold",                category: "GOLD",      amc: "SCB" },
  { symbol: "KFGOLD-A",    nameTH: "KF Gold A",               category: "GOLD",      amc: "KASIKORN" },
  { symbol: "TMBGOLDS",    nameTH: "TMB Gold",                category: "GOLD",      amc: "TMB" },
  { symbol: "ONE-UGD",     nameTH: "ONE US Gold",             category: "GOLD",      amc: "ONE" },

  // ===== Thai REITs =====
  { symbol: "SCBPROP",     nameTH: "SCB Property",            category: "REIT-TH",   amc: "SCB" },
  { symbol: "KFPROP-A",    nameTH: "KF Property A",           category: "REIT-TH",   amc: "KASIKORN" },
  { symbol: "BBLAM-PROP",  nameTH: "BBLAM Property",          category: "REIT-TH",   amc: "BBLAM" },

  // ===== Thai Fixed Income =====
  { symbol: "SCBBOND",     nameTH: "SCB Bond",                category: "FI-TH",     amc: "SCB" },
  { symbol: "KFBOND-A",    nameTH: "KF Bond A",               category: "FI-TH",     amc: "KASIKORN" },

  // ===== Money Market =====
  { symbol: "SCBMFUND",    nameTH: "SCB Money Fund",          category: "MONEY-MKT", amc: "SCB" },
  { symbol: "KFMONEY-A",   nameTH: "KF Money A",              category: "MONEY-MKT", amc: "KASIKORN" },
]

// Group funds by category
export function getFundsByCategory(): Record<MorningstarCategory, FundMapping[]> {
  const result = {} as Record<MorningstarCategory, FundMapping[]>
  for (const category of Object.keys(CATEGORIES) as MorningstarCategory[]) {
    result[category] = FUND_MAPPINGS.filter(f => f.category === category)
  }
  return result
}
