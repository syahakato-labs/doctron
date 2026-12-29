import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

export const resolveElectronPath = (cwd: string): string => {
  try {
    const requireFromCwd = createRequire(join(cwd, "package.json"));
    const electronPath = requireFromCwd("electron");
    if (typeof electronPath === "string" && existsSync(electronPath)) {
      return electronPath;
    }
  } catch {}

  const binName = process.platform === "win32" ? "electron.cmd" : "electron";
  const localBin = join(cwd, "node_modules", ".bin", binName);
  if (existsSync(localBin)) {
    return localBin;
  }

  throw new Error(
    "Electron binary not found. Ensure that `electron` is installed in your project's `devDependencies`."
  );
};
