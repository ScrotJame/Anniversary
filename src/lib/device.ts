/** What the browser tells about the device (each figure may be missing: Safari and Firefox give no memory). */
export type DeviceHints = { cores?: number; memory?: number; saveData?: boolean };

/** A device to go easy on with decorative animation: 4 cores or fewer, 4 GB or less, or data saver on. */
export function isLowEnd({ cores, memory, saveData }: DeviceHints): boolean {
  return Boolean(saveData) || (cores !== undefined && cores <= 4) || (memory !== undefined && memory <= 4);
}

/** The hints of the current browser; {} outside one. */
export function deviceHints(): DeviceHints {
  if (typeof navigator === "undefined") return {};
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return { cores: nav.hardwareConcurrency || undefined, memory: nav.deviceMemory, saveData: nav.connection?.saveData };
}
