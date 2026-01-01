import "./style.css";
// RustのWASMを直接import
import init, { greet, EngineCore } from "../core-wasm/pkg/core_wasm";

async function main() {
  // 1. WASM初期化
  const wasm = await init();

  console.log(greet());

  // 2. エンジンコアの初期化テスト
  const core = new EngineCore();

  // Rustのメモリ空間からデータを覗き見るテスト
  const ptr = core.get_vertices_ptr();
  const len = core.get_vertices_len();
  const memory = new Float32Array(wasm.memory.buffer);
  const vertices = memory.subarray(ptr / 4, ptr / 4 + len);

  console.log("Engine initialized. Vertices from Rust:", vertices);

  const app = document.querySelector<HTMLDivElement>("#app")!;
  app.innerHTML = `
    <div style="font-family: sans-serif; text-align: center;">
      <h1>${greet()}</h1>
      <p>Check the console log for vertex data.</p>
      <canvas id="canvas" width="800" height="600" style="border: 1px solid #333; background: #000;"></canvas>
    </div>
  `;
}

main().catch(console.error);
