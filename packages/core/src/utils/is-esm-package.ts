import fs from "node:fs";
import path from "node:path";

export const isPackageEsm = (dir: string): boolean => {
  const packageJsonPath = path.resolve(dir, "package.json");
  if (!fs.existsSync(packageJsonPath)) {
    return false;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
  } catch (err) {
    throw new Error(`Failed to parse package.json at ${packageJsonPath}`, { cause: err });
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Invalid package.json structure at ${packageJsonPath}`);
  }

  return (parsed as { type?: unknown }).type === "module";
};
