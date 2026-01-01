use glam::{Mat4, Vec3};
use wasm_bindgen::prelude::*;

// 起動時に自動実行される初期化関数
#[wasm_bindgen(start)]
pub fn init() {
    // パニック時に詳細なエラーログをJSコンソールに出す
    console_error_panic_hook::set_once();
}

#[wasm_bindgen]
pub fn greet() -> String {
    "Hello from Rust Raster Engine!".to_string()
}

// エンジンのコア状態
#[wasm_bindgen]
pub struct EngineCore {
    // 頂点データ (JSには直接渡さず、ポインタ経由でアクセスさせる)
    vertices: Vec<f32>,
    indices: Vec<u32>,
    uniforms: Vec<f32>, // 行列 4x4
}

#[wasm_bindgen]
impl EngineCore {
    #[wasm_bindgen(constructor)]
    pub fn new() -> EngineCore {
        // --- 立方体 (Cube) のデータ ---
        // 各面4頂点 × 6面 = 24頂点
        // [x, y, z, r, g, b]
        let vertices = vec![
            // Front face (Red)
            -0.5, -0.5, 0.5, 1.0, 0.0, 0.0, 0.5, -0.5, 0.5, 1.0, 0.0, 0.0, 0.5, 0.5, 0.5, 1.0, 0.0,
            0.0, -0.5, 0.5, 0.5, 1.0, 0.0, 0.0, // Back face (Green)
            -0.5, -0.5, -0.5, 0.0, 1.0, 0.0, -0.5, 0.5, -0.5, 0.0, 1.0, 0.0, 0.5, 0.5, -0.5, 0.0,
            1.0, 0.0, 0.5, -0.5, -0.5, 0.0, 1.0, 0.0, // Top face (Blue)
            -0.5, 0.5, -0.5, 0.0, 0.0, 1.0, -0.5, 0.5, 0.5, 0.0, 0.0, 1.0, 0.5, 0.5, 0.5, 0.0, 0.0,
            1.0, 0.5, 0.5, -0.5, 0.0, 0.0, 1.0, // Bottom face (Yellow)
            -0.5, -0.5, -0.5, 1.0, 1.0, 0.0, 0.5, -0.5, -0.5, 1.0, 1.0, 0.0, 0.5, -0.5, 0.5, 1.0,
            1.0, 0.0, -0.5, -0.5, 0.5, 1.0, 1.0, 0.0, // Right face (Magenta)
            0.5, -0.5, -0.5, 1.0, 0.0, 1.0, 0.5, 0.5, -0.5, 1.0, 0.0, 1.0, 0.5, 0.5, 0.5, 1.0, 0.0,
            1.0, 0.5, -0.5, 0.5, 1.0, 0.0, 1.0, // Left face (Cyan)
            -0.5, -0.5, -0.5, 0.0, 1.0, 1.0, -0.5, -0.5, 0.5, 0.0, 1.0, 1.0, -0.5, 0.5, 0.5, 0.0,
            1.0, 1.0, -0.5, 0.5, -0.5, 0.0, 1.0, 1.0,
        ];

        let indices = vec![
            0, 1, 2, 0, 2, 3, // Front
            4, 5, 6, 4, 6, 7, // Back
            8, 9, 10, 8, 10, 11, // Top
            12, 13, 14, 12, 14, 15, // Bottom
            16, 17, 18, 16, 18, 19, // Right
            20, 21, 22, 20, 22, 23, // Left
        ];

        let uniforms = Mat4::IDENTITY.to_cols_array().to_vec();

        EngineCore {
            vertices,
            indices,
            uniforms,
        }
    }

    // --- 毎フレーム呼ぶ更新関数 ---
    pub fn update(&mut self, time: f32, aspect: f32) {
        // 1. プロジェクション行列 (カメラのレンズ: 画角45度)
        let projection = Mat4::perspective_rh(
            45.0_f32.to_radians(), // fov
            aspect,                // アスペクト比
            0.1,                   // near
            100.0,                 // far
        );

        // 2. ビュー行列 (カメラの位置)
        let view = Mat4::look_at_rh(
            Vec3::new(0.0, 2.0, 3.0), // カメラ位置 (ちょっと上から見下ろす)
            Vec3::ZERO,               // 見る先 (原点)
            Vec3::Y,                  // 上方向
        );

        // 3. モデル行列 (物体の回転)
        let model = Mat4::from_rotation_y(time); // Y軸回転

        // MVP行列 = P * V * M
        let mvp = projection * view * model;

        // Rustのメモリを更新
        self.uniforms = mvp.to_cols_array().to_vec();
    }

    // JS用: 頂点データのメモリアドレス（ポインタ）を返す
    pub fn get_vertices_ptr(&self) -> *const f32 {
        self.vertices.as_ptr()
    }

    // JS用: 頂点データの要素数（floatの個数）を返す
    pub fn get_vertices_len(&self) -> usize {
        self.vertices.len()
    }

    // 頂点データのメモリアドレス（ポインタ）を返す
    pub fn get_indices_ptr(&self) -> *const u32 {
        self.indices.as_ptr()
    }

    // JS用: 頂点データの要素数（floatの個数）を返す
    pub fn get_indices_len(&self) -> usize {
        self.indices.len()
    }

    // JS用: 行列データのメモリアドレス（ポインタ）を返す
    pub fn get_uniforms_ptr(&self) -> *const f32 {
        self.uniforms.as_ptr()
    }

    // JS用: 行列データの要素数（floatの個数）を返す
    pub fn get_uniforms_len(&self) -> usize {
        self.uniforms.len()
    }
}
