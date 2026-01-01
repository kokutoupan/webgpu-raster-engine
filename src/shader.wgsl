// Uniform Buffer の構造体定義
struct Uniforms {
    mvpMatrix: mat4x4<f32>,
};

// Group 0, Binding 0 にデータを紐付ける
@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct VertexInput {
    @location(0) position: vec3<f32>,
    @location(1) color: vec3<f32>, // 追加: 頂点カラー
};

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) color: vec3<f32>,
};

@vertex
fn vs_main(input: VertexInput) -> VertexOutput {
    var out: VertexOutput;
    // 受け取った座標をそのまま使う (w=1.0)
    out.position = uniforms.mvpMatrix * vec4<f32>(input.position, 1.0);
    // 座標の色を少し混ぜて出力 (デバッグ用にかっこよく)
    out.color = input.color;
    return out;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
    // 頂点シェーダーから来た色をそのまま表示
    return vec4<f32>(input.color, 1.0);
}