import { bakeDetailedSurfaceOnMainThread, type DetailedSurfaceData, type SurfaceBakeRequest } from "./texture-bake.js";

function createSurfaceWorker(): Worker {
  return new Worker(new URL("./texture-worker.ts", import.meta.url), { type: "module" });
}

/** One job at a time per baker, with the same typed-array path on either side of the worker boundary. */
export class SurfaceTextureBaker {
  private worker?: Worker;
  private workerUnavailable = false;
  private closed = false;
  private cancel?: () => void;

  constructor(private readonly makeWorker = createSurfaceWorker) {}

  bake(request: SurfaceBakeRequest): Promise<DetailedSurfaceData> {
    if (this.closed || this.cancel) throw new Error("Surface baker is closed or already running.");
    return new Promise((resolve, reject) => {
      const controller = new AbortController();
      const clear = () => {
        this.cancel = undefined;
        if (this.worker) {
          this.worker.onmessage = null;
          this.worker.onerror = null;
          this.worker.onmessageerror = null;
        }
      };
      this.cancel = () => {
        const error = new Error("Surface bake cancelled.");
        controller.abort(error);
        clear();
        reject(error);
      };
      const fallback = () => {
        this.worker?.terminate();
        this.worker = undefined;
        this.workerUnavailable = true;
        void bakeDetailedSurfaceOnMainThread(request, controller.signal).then(
          (data) => { clear(); resolve(data); },
          (error) => { clear(); reject(error); },
        );
      };
      if (this.workerUnavailable) {
        fallback();
        return;
      }
      try {
        const worker = (this.worker ??= this.makeWorker());
        worker.onmessage = ({ data }: MessageEvent<DetailedSurfaceData>) => {
          clear();
          resolve(data);
        };
        worker.onerror = (event) => {
          event.preventDefault();
          fallback();
        };
        worker.onmessageerror = fallback;
        worker.postMessage(request);
      } catch {
        fallback();
      }
    });
  }

  dispose(): void {
    this.closed = true;
    this.cancel?.();
    this.worker?.terminate();
    this.worker = undefined;
  }
}
