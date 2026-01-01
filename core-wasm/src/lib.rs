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
}

#[wasm_bindgen]
impl EngineCore {
    #[wasm_bindgen(constructor)]
    pub fn new() -> EngineCore {
        // シンプルな三角形の頂点データ (x, y, z)
        let vertices = vec![
            0.0, 0.5, 0.0, // Top
            -0.5, -0.5, 0.0, // Bottom Left
            0.5, -0.5, 0.0, // Bottom Right
        ];

        EngineCore { vertices }
    }

    // JS用: 頂点データのメモリアドレス（ポインタ）を返す
    pub fn get_vertices_ptr(&self) -> *const f32 {
        self.vertices.as_ptr()
    }

    // JS用: 頂点データの要素数（floatの個数）を返す
    pub fn get_vertices_len(&self) -> usize {
        self.vertices.len()
    }
}
