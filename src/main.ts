import "./style.css";
// RustのWASMと型定義をインポート
import init, { EngineCore } from "../core-wasm/pkg/core_wasm";
// シェーダーを文字列として読み込む (Viteの機能)
import shaderCode from "./shader.wgsl?raw";

async function main() {
  // 1. Rust (WASM) の初期化
  const wasm = await init();
  const core = new EngineCore();
  console.log("🦀 Rust Engine Initialized");

  // 2. WebGPU の初期化
  if (!navigator.gpu) {
    throw new Error("WebGPU is not supported on this browser.");
  }
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error("No appropriate GPUAdapter found.");
  const device = await adapter.requestDevice();

  // 3. Canvas の設定
  const canvas = document.querySelector<HTMLCanvasElement>("#canvas")!;
  const context = canvas.getContext("webgpu") as GPUCanvasContext;
  const presentationFormat = navigator.gpu.getPreferredCanvasFormat();
  context.configure({
    device,
    format: presentationFormat,
    alphaMode: "premultiplied",
  });

  // ==============================================
  // 🦀 Rust から頂点データを取得 & GPUへ転送
  // ==============================================

  // ==============================================
  // 1. 頂点バッファ (Vertex Buffer)
  // ==============================================
  const vPtr = core.get_vertices_ptr();
  const vLen = core.get_vertices_len();
  const vMemory = new Float32Array(wasm.memory.buffer);
  const verticesData = vMemory.subarray(vPtr / 4, vPtr / 4 + vLen);

  const vertexBuffer = device.createBuffer({
    label: "Vertex Buffer",
    size: verticesData.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    mappedAtCreation: true,
  });
  new Float32Array(vertexBuffer.getMappedRange()).set(verticesData);
  vertexBuffer.unmap();

  // ==============================================
  // 2. インデックスバッファ (Index Buffer) ★追加
  // ==============================================
  const iPtr = core.get_indices_ptr();
  const iLen = core.get_indices_len();

  // u32 なので 4バイト区切り (Uint32Array)
  const iMemory = new Uint32Array(wasm.memory.buffer);
  const indicesData = iMemory.subarray(iPtr / 4, iPtr / 4 + iLen);

  const indexBuffer = device.createBuffer({
    label: "Index Buffer",
    size: indicesData.byteLength,
    usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST, // .INDEX が重要
    mappedAtCreation: true,
  });
  new Uint32Array(indexBuffer.getMappedRange()).set(indicesData);
  indexBuffer.unmap();

  // ==============================================
  // ★ Uniform Buffer の作成
  // ==============================================
  // 4x4行列 = 16 floats = 64 bytes
  const uniformBufferSize = 64;
  const uniformBuffer = device.createBuffer({
    size: uniformBufferSize,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST, // UNIFORM必須
  });

  // ==============================================
  // ★ 深度テクスチャの作成
  // ==============================================
  // 画面サイズが変わったら作り直す必要があるが、今回は固定サイズで簡易実装
  const depthTexture = device.createTexture({
    size: [canvas.width, canvas.height],
    format: "depth24plus", // 一般的な深度フォーマット
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
  });

  // ==============================================
  // 🎨 レンダーパイプラインの構築
  // ==============================================
  const shaderModule = device.createShaderModule({ code: shaderCode });

  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: {
      module: shaderModule,
      entryPoint: "vs_main",
      buffers: [
        {
          arrayStride: 4 * 6, // 1頂点あたりのバイト数 (x,y,z の float3つ分 = 12byte)
          attributes: [
            {
              format: "float32x3", // vec3<f32>
              offset: 0,
              shaderLocation: 0, // wgslの @location(0)
            },
            {
              format: "float32x3", // vec3<f32>
              offset: 4 * 3,
              shaderLocation: 1, // wgslの @location(1)
            },
          ],
        },
      ],
    },
    fragment: {
      module: shaderModule,
      entryPoint: "fs_main",
      targets: [{ format: presentationFormat }],
    },
    depthStencil: {
      depthWriteEnabled: true,
      depthCompare: "less",
      format: "depth24plus",
    },
    primitive: {
      topology: "triangle-list", // 三角形リスト
      cullMode: "back", // 背面をカリング
    },
  });

  const uniformBindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0), // シェーダーの @group(0) に対応
    entries: [
      {
        binding: 0, // シェーダーの @binding(0) に対応
        resource: { buffer: uniformBuffer },
      },
    ],
  });

  // ==============================================
  // 🎬 描画ループ (レンダリング)
  // ==============================================
  function frame(timestamp: number) {
    // 1. Rustで行列計算 (秒単位の時間を渡す)
    const time = timestamp / 1000;
    const aspect = canvas.width / canvas.height;
    core.update(time, aspect);

    // 2. Rustから行列データを取得
    const uPtr = core.get_uniforms_ptr();
    const uLen = core.get_uniforms_len();
    const uMemory = new Float32Array(wasm.memory.buffer);
    // コピー用のビューを作成
    const uniformData = uMemory.subarray(uPtr / 4, uPtr / 4 + uLen);

    // 3. WebGPUのバッファに行列を書き込む
    device.queue.writeBuffer(uniformBuffer, 0, uniformData);

    // コマンドエンコーダ作成
    const commandEncoder = device.createCommandEncoder();

    // 描画先のテクスチャを取得
    const textureView = context.getCurrentTexture().createView();

    const renderPassDescriptor: GPURenderPassDescriptor = {
      colorAttachments: [
        {
          view: textureView,
          clearValue: { r: 0.1, g: 0.1, b: 0.1, a: 1.0 }, // 背景色 (ダークグレー)
          loadOp: "clear",
          storeOp: "store",
        },
      ],
      depthStencilAttachment: {
        view: depthTexture.createView(),
        depthLoadOp: "clear",
        depthStoreOp: "store",
        depthClearValue: 1.0,
      },
    };

    const passEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(pipeline);

    passEncoder.setBindGroup(0, uniformBindGroup);

    passEncoder.setVertexBuffer(0, vertexBuffer);
    passEncoder.setIndexBuffer(indexBuffer, "uint32"); // インデックスバッファを設定
    passEncoder.drawIndexed(iLen, 1, 0, 0, 0);
    passEncoder.end();

    // コマンドをキューに送信
    device.queue.submit([commandEncoder.finish()]);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch(console.error);
