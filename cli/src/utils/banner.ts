import pc from "picocolors";

const PAPERCLIP_ART = ["  K A L E I D O S C O P E"] as const;

const TAGLINE = "Agent orchestration studio";

export function printPaperclipCliBanner(): void {
  const lines = [
    "",
    ...PAPERCLIP_ART.map((line) => pc.cyan(line)),
    pc.blue("  ───────────────────────────────────────────────────────"),
    pc.bold(pc.white(`  ${TAGLINE}`)),
    "",
  ];

  console.log(lines.join("\n"));
}
