export type SupportedBank = {
  code: string;
  name: string;
  mark: string;
  color: string;
};

export const supportedBanks: SupportedBank[] = [
  { code: "970436", name: "Vietcombank", mark: "VCB", color: "#087c48" },
  { code: "970422", name: "MB Bank", mark: "MB", color: "#1754a1" },
  { code: "970407", name: "Techcombank", mark: "TCB", color: "#d71920" },
  { code: "970418", name: "BIDV", mark: "BIDV", color: "#006b83" },
  { code: "970415", name: "VietinBank", mark: "VTB", color: "#0875bd" },
  { code: "970416", name: "ACB", mark: "ACB", color: "#1768ad" },
  { code: "970432", name: "VPBank", mark: "VP", color: "#168443" },
  { code: "970423", name: "TPBank", mark: "TP", color: "#6f2c91" },
  { code: "970403", name: "Sacombank", mark: "STB", color: "#1268b3" },
  { code: "970405", name: "Agribank", mark: "AGRI", color: "#8f1c3f" },
];

export const findBank = (code?: string | null) =>
  supportedBanks.find(bank => bank.code === code);

export function BankLogo({ code, name }: { code?: string | null; name?: string }) {
  const bank = findBank(code);
  if (!bank) return null;
  return <span className="bank-logo" style={{ "--bank-color": bank.color } as CSSProperties} aria-label={`${name || bank.name} logo`}>{bank.mark}</span>;
}
import type { CSSProperties } from "react";
