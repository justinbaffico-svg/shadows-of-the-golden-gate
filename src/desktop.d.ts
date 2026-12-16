import type { DiskSaveBridgeHost } from "./state/save-disk-storage.js";

declare global {
  interface Window extends DiskSaveBridgeHost {
    readonly sotggDesktop?: {
      readonly isDesktop: true;
      readonly platform: "darwin" | "win32" | "linux";
      readonly fullscreen: {
        active(): boolean;
        toggle(): void;
        subscribe(listener: () => void): () => void;
      };
    };
  }
}
