import type { UIAdapterModule } from "../types";
import { parseCodingCliLocalStdoutLine, buildCodingCliLocalConfig } from "@paperclipai/adapter-coding-cli-local/ui";
import { CodingCliLocalConfigFields } from "./config-fields";

export const codingCliLocalUIAdapter: UIAdapterModule = {
  type: "coding_cli_local",
  label: "Antigravity / Coding CLI",
  parseStdoutLine: parseCodingCliLocalStdoutLine,
  ConfigFields: CodingCliLocalConfigFields,
  buildAdapterConfig: buildCodingCliLocalConfig,
};
