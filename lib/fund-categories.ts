export type MorningstarCategory =
  | "EQ-TH"
  | "EQ-GLOB"
  | "EQ-ASIA"
  | "EQ-US"
  | "EQ-CHINA"
  | "EQ-TECH"
  | "EQ-HEALTH"
  | "EQ-ENERGY"
  | "EQ-FIN"
  | "FI-TH"
  | "FI-GLOB"
  | "MONEY-MKT"
  | "MIXED"
  | "GOLD"
  | "REIT-TH"
  | "REIT-GLOB"
  | "COMMODITY"
  | "ALT"

export interface FundCategory {
  id: MorningstarCategory
  nameTH: string
  nameEN: string
  color: string
  icon: string
}

export interface FundMapping {
  symbol: string
  nameTH: string
  nameEN?: string
  category: MorningstarCategory
  amc: string
}

export const CATEGORIES: Record<MorningstarCategory, FundCategory> = {
  "EQ-TH": { id: "EQ-TH", nameTH: "Thai Equity", nameEN: "Thai Equity", color: "#00e5a0", icon: "TH" },
  "EQ-GLOB": { id: "EQ-GLOB", nameTH: "Global Equity", nameEN: "Global Equity", color: "#38bdf8", icon: "GL" },
  "EQ-ASIA": { id: "EQ-ASIA", nameTH: "Asia Equity", nameEN: "Asia Equity", color: "#a78bfa", icon: "AS" },
  "EQ-US": { id: "EQ-US", nameTH: "US Equity", nameEN: "US Equity", color: "#60a5fa", icon: "US" },
  "EQ-CHINA": { id: "EQ-CHINA", nameTH: "China Equity", nameEN: "China Equity", color: "#f87171", icon: "CN" },
  "EQ-TECH": { id: "EQ-TECH", nameTH: "Technology", nameEN: "Technology", color: "#c084fc", icon: "TX" },
  "EQ-HEALTH": { id: "EQ-HEALTH", nameTH: "Healthcare", nameEN: "Healthcare", color: "#34d399", icon: "HC" },
  "EQ-ENERGY": { id: "EQ-ENERGY", nameTH: "Energy", nameEN: "Energy", color: "#fb923c", icon: "EN" },
  "EQ-FIN": { id: "EQ-FIN", nameTH: "Financial", nameEN: "Financial", color: "#fbbf24", icon: "FI" },
  "FI-TH": { id: "FI-TH", nameTH: "Thai Fixed Income", nameEN: "Thai Fixed Income", color: "#94a3b8", icon: "BD" },
  "FI-GLOB": { id: "FI-GLOB", nameTH: "Global Fixed Income", nameEN: "Global Fixed Income", color: "#7dd3fc", icon: "GB" },
  "MONEY-MKT": { id: "MONEY-MKT", nameTH: "Money Market", nameEN: "Money Market", color: "#d1d5db", icon: "MM" },
  "MIXED": { id: "MIXED", nameTH: "Mixed", nameEN: "Mixed", color: "#e879f9", icon: "MX" },
  "GOLD": { id: "GOLD", nameTH: "Gold", nameEN: "Gold", color: "#eab308", icon: "AU" },
  "REIT-TH": { id: "REIT-TH", nameTH: "Thai REITs", nameEN: "Thai REITs", color: "#f472b6", icon: "RP" },
  "REIT-GLOB": { id: "REIT-GLOB", nameTH: "Global REITs", nameEN: "Global REITs", color: "#fb7185", icon: "RG" },
  "COMMODITY": { id: "COMMODITY", nameTH: "Commodities", nameEN: "Commodities", color: "#78716c", icon: "CM" },
  "ALT": { id: "ALT", nameTH: "Alternative", nameEN: "Alternative", color: "#6366f1", icon: "AL" },
}

export const FUND_MAPPINGS: FundMapping[] = [
  { symbol: "SCBSET", nameTH: "SCB SET", category: "EQ-TH", amc: "SCB" },
  { symbol: "KFSDIV", nameTH: "KF-SDIV", category: "EQ-TH", amc: "KASIKORN" },
  { symbol: "TMBSET50", nameTH: "TMB SET50", category: "EQ-TH", amc: "TMB" },
  { symbol: "BBLAM-SET", nameTH: "BBLAM SET", category: "EQ-TH", amc: "BBLAM" },
  { symbol: "UOBSET", nameTH: "UOB SET", category: "EQ-TH", amc: "UOB" },
  { symbol: "PRINCIPAL-TSET50", nameTH: "Principal TSET50", category: "EQ-TH", amc: "PRINCIPAL" },
  { symbol: "SCBDSTAR", nameTH: "SCB Developed Markets", category: "EQ-GLOB", amc: "SCB" },
  { symbol: "KFGDIV", nameTH: "KF Global Dividend", category: "EQ-GLOB", amc: "KASIKORN" },
  { symbol: "BBLAM-NRGF", nameTH: "BBLAM Global", category: "EQ-GLOB", amc: "BBLAM" },
  { symbol: "TMBGQG", nameTH: "TMB Global Quality", category: "EQ-GLOB", amc: "TMB" },
  { symbol: "KFHCARE-A", nameTH: "KF Health Care", category: "EQ-GLOB", amc: "KASIKORN" },
  { symbol: "SCBKEQTG", nameTH: "SCB Kepler US", category: "EQ-US", amc: "SCB" },
  { symbol: "KFUS-A", nameTH: "KF-US-A", category: "EQ-US", amc: "KASIKORN" },
  { symbol: "BBLAM-USEQUITY", nameTH: "BBLAM US Equity", category: "EQ-US", amc: "BBLAM" },
  { symbol: "TMBUSSM", nameTH: "TMB US Small Mid", category: "EQ-US", amc: "TMB" },
  { symbol: "PRINCIPAL-USA", nameTH: "Principal US Equity", category: "EQ-US", amc: "PRINCIPAL" },
  { symbol: "ONE-UWE", nameTH: "ONE US Equity", category: "EQ-US", amc: "ONE" },
  { symbol: "SCBAPAC", nameTH: "SCB Asia Pacific", category: "EQ-ASIA", amc: "SCB" },
  { symbol: "KFAPAC-A", nameTH: "KF Asia Pacific", category: "EQ-ASIA", amc: "KASIKORN" },
  { symbol: "PHATRA-ASEAN", nameTH: "Phatra ASEAN", category: "EQ-ASIA", amc: "PHATRA" },
  { symbol: "SCBCHA", nameTH: "SCB China", category: "EQ-CHINA", amc: "SCB" },
  { symbol: "KFCHINA-A", nameTH: "KF-CHINA-A", category: "EQ-CHINA", amc: "KASIKORN" },
  { symbol: "BBLAM-CHENGDM", nameTH: "BBLAM China Equity", category: "EQ-CHINA", amc: "BBLAM" },
  { symbol: "SCBDIGI", nameTH: "SCB Digital", category: "EQ-TECH", amc: "SCB" },
  { symbol: "KFTECHRMF", nameTH: "KF Tech RMF", category: "EQ-TECH", amc: "KASIKORN" },
  { symbol: "BBLAM-TECHINNO", nameTH: "BBLAM Tech Innovation", category: "EQ-TECH", amc: "BBLAM" },
  { symbol: "PRINCIPAL-VNEQ", nameTH: "Principal VNEQ Tech", category: "EQ-TECH", amc: "PRINCIPAL" },
  { symbol: "TMBGTECH", nameTH: "TMB Global Tech", category: "EQ-TECH", amc: "TMB" },
  { symbol: "ONE-TECH", nameTH: "ONE Technology", category: "EQ-TECH", amc: "ONE" },
  { symbol: "KFHCARE-A", nameTH: "KF Health Care A", category: "EQ-HEALTH", amc: "KASIKORN" },
  { symbol: "BBLAM-HLTH", nameTH: "BBLAM Health", category: "EQ-HEALTH", amc: "BBLAM" },
  { symbol: "PRINCIPAL-HEALTHCARE", nameTH: "Principal HC", category: "EQ-HEALTH", amc: "PRINCIPAL" },
  { symbol: "SCBOILF", nameTH: "SCB Oil Fund", category: "EQ-ENERGY", amc: "SCB" },
  { symbol: "KFOIL-A", nameTH: "KF Oil A", category: "EQ-ENERGY", amc: "KASIKORN" },
  { symbol: "SCBGOLD", nameTH: "SCB Gold", category: "GOLD", amc: "SCB" },
  { symbol: "KFGOLD-A", nameTH: "KF Gold A", category: "GOLD", amc: "KASIKORN" },
  { symbol: "TMBGOLDS", nameTH: "TMB Gold", category: "GOLD", amc: "TMB" },
  { symbol: "ONE-UGD", nameTH: "ONE US Gold", category: "GOLD", amc: "ONE" },
  { symbol: "SCBPROP", nameTH: "SCB Property", category: "REIT-TH", amc: "SCB" },
  { symbol: "KFPROP-A", nameTH: "KF Property A", category: "REIT-TH", amc: "KASIKORN" },
  { symbol: "BBLAM-PROP", nameTH: "BBLAM Property", category: "REIT-TH", amc: "BBLAM" },
  { symbol: "SCBBOND", nameTH: "SCB Bond", category: "FI-TH", amc: "SCB" },
  { symbol: "KFBOND-A", nameTH: "KF Bond A", category: "FI-TH", amc: "KASIKORN" },
  { symbol: "SCBMFUND", nameTH: "SCB Money Fund", category: "MONEY-MKT", amc: "SCB" },
  { symbol: "KFMONEY-A", nameTH: "KF Money A", category: "MONEY-MKT", amc: "KASIKORN" },
]

export function getFundsByCategory(): Record<MorningstarCategory, FundMapping[]> {
  const result = {} as Record<MorningstarCategory, FundMapping[]>
  for (const category of Object.keys(CATEGORIES) as MorningstarCategory[]) {
    result[category] = FUND_MAPPINGS.filter((fund) => fund.category === category)
  }
  return result
}
