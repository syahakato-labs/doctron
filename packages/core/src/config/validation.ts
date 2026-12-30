export const assertNonEmptyString = (value: unknown, field: string, configPath?: string): string => {
  if (typeof value !== "string" || value.trim().length === 0) {
    const suffix = configPath ? ` (${configPath})` : "";
    throw new Error(`Invalid config: "${field}" must be a non-empty string${suffix}.`);
  }
  return value.trim();
};
