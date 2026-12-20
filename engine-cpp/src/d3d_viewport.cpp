/*-----------------------------------------------------------------------------
  Layering strategi swapchain D3D11 vs WebView2 (Tahap 1)

  Pendapatannya: child HWND terpisah (WS_CHILD | WS_CLIPSIBLINGS) yang menjadi
  target CreateSwapChainForHwnd, bukan main HWND webview secara langsung.
  Alasannya:

  1. Tauri window dijalankan dengan "transparent": false (lihat
     src-tauri/tauri.conf.json) agar area klien jendela tidak tembus ke
     desktop wallpaper.
  2. Child HWND diposisikan di atas area slot preview `stageFrameRef` melalui
     engineSetViewport(x, y, w, h, visible). Swapchain D3D11 me-render ke
     permukaan child HWND ini, sehingga kanvas gradient terlihat hanya di
     area stage yang diinginkan tanpa menutupi seluruh UI web.
  3. Visibilitas child HWND dikontrol lewat ShowWindow(SW_SHOW/SW_HIDE)
     melalui flag `visible` di engineSetViewport, sehingga saat halaman Editor
     ditinggalkan atau modal penuh menutupi stage, child HWND dapat
     disembunyikan sepenuhnya.
  4. Menghindari kompleksitas DirectComposition; child HWND cukup untuk
     layering Tahap 1.

  Referensi konfigurasi: src-tauri/tauri.conf.json (window.transparent = false),
  dan ui-ts/src/pages/EditorPage.tsx (ResizeObserver + devicePixelRatio untuk
  set_viewport, termasuk visible=false pada cleanup).
-----------------------------------------------------------------------------*/

#include "../include/framern_c_api.h"

#include <windows.h>
#include <d3d11.h>
#include <d3dcompiler.h>
#include <dxgi.h>
#include <wrl.h>

#include <cmath>
#include <cstring>
#include <mutex>

using Microsoft::WRL::ComPtr;

/*-----------------------------------------------------------------------------
  Shader sources (compiled at runtime dengan D3DCompile dari
  d3dcompiler_47.dll, yang terdistribusi bersama Windows 10/11 SDK.
  Tidak ada library eksternal.)
-----------------------------------------------------------------------------*/
static const char* kVertexShaderHlsl = R"(
struct VS_INPUT {
    float2 pos : POSITION;
    float2 uv  : TEXCOORD0;
};
struct VS_OUTPUT {
    float4 pos : SV_POSITION;
    float2 uv  : TEXCOORD0;
};
VS_OUTPUT main(VS_INPUT input) {
    VS_OUTPUT output;
    output.pos = float4(input.pos, 0.0, 1.0);
    output.uv  = input.uv;
    return output;
}
)";

static const char* kPixelShaderHlsl = R"(
cbuffer Constants : register(b0) {
    float playhead;
    float perf_mode;
    float2 viewport_size;
    float _pad;
};

float4 PSMain(float4 pos : SV_POSITION, float2 uv : TEXCOORD0) : SV_TARGET {
    float3 color;
    if (perf_mode > 0.5) {
        /* Tahap 1 perf mode: flat matte, single dominant color shifting with playhead. */
        color = float3(0.08 + 0.25 * playhead, 0.06, 0.14);
    } else {
        /* Full showcase mode: smooth animated gradient following playhead. */
        float3 c1 = float3(0.04, 0.04, 0.10);
        float3 c2 = float3(0.22, 0.08, 0.28);
        float3 c3 = float3(0.06, 0.20, 0.10);
        float t = sin(playhead * 6.2831853);
        float3 c12 = lerp(c1, c2, saturate(t * 0.5 + 0.5));
        color = lerp(c12, c3, playhead);
        /* Subtle diagonal banding so the gradient looks "alive" on screen. */
        float band = sin((uv.x + uv.y + playhead) * 40.0) * 0.03;
        color += band;
    }
    return float4(color, 1.0);
}
)";

/* Full-screen quad covering the viewport. */
struct Vertex {
    float x, y;
    float u, v;
};

static const Vertex kQuadVertices[4] = {
    {-1.0f, -1.0f, 0.0f, 1.0f},
    { 1.0f, -1.0f, 1.0f, 1.0f},
    {-1.0f,  1.0f, 0.0f, 0.0f},
    { 1.0f,  1.0f, 1.0f, 0.0f},
};

/*-----------------------------------------------------------------------------
  Engine implementation.
-----------------------------------------------------------------------------*/
struct FramernEngine {
    HWND parent_hwnd = nullptr;
    HWND child_hwnd = nullptr;
    int32_t viewport_x = 0;
    int32_t viewport_y = 0;
    int32_t viewport_w = 0;
    int32_t viewport_h = 0;
    bool visible = false;
    float playhead = 0.0f;
    int perf_mode = 0;

    ComPtr<ID3D11Device> device;
    ComPtr<ID3D11DeviceContext> context;
    ComPtr<IDXGISwapChain> swapchain;
    ComPtr<ID3D11RenderTargetView> rtv;
    ComPtr<ID3D11VertexShader> vs;
    ComPtr<ID3D11PixelShader> ps;
    ComPtr<ID3D11InputLayout> input_layout;
    ComPtr<ID3D11Buffer> vertex_buffer;
    ComPtr<ID3D11Buffer> constant_buffer;

    bool initialized = false;
    std::mutex render_mutex;
};

struct ConstantBufferData {
    float playhead;
    float perf_mode;
    float viewport_w;
    float viewport_h;
};

static FramernEngineResult compile_shader_from_memory(
    const char* source, size_t source_len,
    const char* entry_point, const char* target,
    ID3DBlob** out_blob) {
    UINT flags = D3DCOMPILE_ENABLE_STRICTNESS;
#if defined(_DEBUG)
    flags |= D3DCOMPILE_DEBUG;
#endif
    ID3DBlob* error_blob = nullptr;
    HRESULT hr = D3DCompile(
        source, source_len,
        "framern_shader.hlsl", nullptr, D3D_COMPILE_STANDARD_FILE_INCLUDE,
        entry_point, target, flags, 0, out_blob, &error_blob);
    if (FAILED(hr)) {
        if (error_blob) error_blob->Release();
        return FRAMERN_ERR_INIT_FAILED;
    }
    if (error_blob) error_blob->Release();
    return FRAMERN_OK;
}

/*-----------------------------------------------------------------------------
  Bebaskan semua resource D3D11 + child HWND tanpa menghapus struct engine
  itu sendiri (digunakan untuk idempotensi create dan untuk destroy).
-----------------------------------------------------------------------------*/
static void release_engine_resources(FramernEngine* eng) {
    std::lock_guard<std::mutex> lock(eng->render_mutex);
    if (eng->child_hwnd) {
        ::DestroyWindow(eng->child_hwnd);
        eng->child_hwnd = nullptr;
    }
    eng->rtv.Reset();
    eng->swapchain.Reset();
    eng->vs.Reset();
    eng->ps.Reset();
    eng->input_layout.Reset();
    eng->vertex_buffer.Reset();
    eng->constant_buffer.Reset();
    eng->context.Reset();
    eng->device.Reset();
    eng->initialized = false;
}

extern "C" FramernEngineResult framern_engine_create(void** out_engine, void* hwnd) {
    if (!out_engine || !hwnd) return FRAMERN_ERR_INVALID_ARG;

    HWND hWndParent = static_cast<HWND>(hwnd);

    /* Idempoten: jika engine sudah ada dan diinisialisasi, bersihkan dulu
     * sebelum menciptakan baru (aman dipanggil ulang saat ganti halaman). */
    if (*out_engine != nullptr) {
        auto* old_eng = static_cast<FramernEngine*>(*out_engine);
        release_engine_resources(old_eng);
        delete old_eng;
        *out_engine = nullptr;
    }

    auto* engine = new (std::nothrow) FramernEngine();
    if (!engine) return FRAMERN_ERR_OUT_OF_MEMORY;
    engine->parent_hwnd = hWndParent;

    /* Buat child HWND khusus untuk target swapchain D3D11. Tidak clamped
     * di sini — width/height disimpan apa adanya; guard dilakukan pada
     * set_viewport dan render. */
    engine->viewport_w = 0;
    engine->viewport_h = 0;
    engine->visible = false;

    UINT create_device_flags = 0;
#if defined(_DEBUG)
    create_device_flags |= D3D11_CREATE_DEVICE_DEBUG;
#endif

    D3D_FEATURE_LEVEL feature_levels[] = {
        D3D_FEATURE_LEVEL_11_1,
        D3D_FEATURE_LEVEL_11_0,
    };
    D3D_FEATURE_LEVEL feature_level;

    ComPtr<ID3D11Device> device;
    ComPtr<ID3D11DeviceContext> context;
    HRESULT hr = D3D11CreateDevice(
        nullptr, D3D_DRIVER_TYPE_HARDWARE, nullptr,
        create_device_flags,
        feature_levels, static_cast<UINT>(std::size(feature_levels)),
        D3D11_SDK_VERSION, &device, &feature_level, &context);
    if (FAILED(hr)) {
        delete engine;
        return FRAMERN_ERR_INIT_FAILED;
    }

    engine->device = device;
    engine->context = context;

    /* Compile shaders. */
    ComPtr<ID3DBlob> vs_blob, ps_blob;
    hr = compile_shader_from_memory(
        kVertexShaderHlsl, std::strlen(kVertexShaderHlsl), "main", "vs_4_0", &vs_blob);
    if (FAILED(hr)) { delete engine; return FRAMERN_ERR_INIT_FAILED; }
    hr = compile_shader_from_memory(
        kPixelShaderHlsl, std::strlen(kPixelShaderHlsl), "main", "ps_4_0", &ps_blob);
    if (FAILED(hr)) { delete engine; return FRAMERN_ERR_INIT_FAILED; }

    hr = engine->device->CreateVertexShader(
        vs_blob->GetBufferPointer(), vs_blob->GetBufferSize(), nullptr, &engine->vs);
    if (FAILED(hr)) { delete engine; return FRAMERN_ERR_INIT_FAILED; }
    hr = engine->device->CreatePixelShader(
        ps_blob->GetBufferPointer(), ps_blob->GetBufferSize(), nullptr, &engine->ps);
    if (FAILED(hr)) { delete engine; return FRAMERN_ERR_INIT_FAILED; }

    D3D11_INPUT_ELEMENT_DESC input_layout[] = {
        {"POSITION", 0, DXGI_FORMAT_R32G32_FLOAT, 0, 0,  D3D11_INPUT_PER_VERTEX_DATA, 0},
        {"TEXCOORD", 0, DXGI_FORMAT_R32G32_FLOAT, 0, 8, D3D11_INPUT_PER_VERTEX_DATA, 0},
    };
    hr = engine->device->CreateInputLayout(
        input_layout, static_cast<UINT>(std::size(input_layout)),
        vs_blob->GetBufferPointer(), vs_blob->GetBufferSize(), &engine->input_layout);
    if (FAILED(hr)) { delete engine; return FRAMERN_ERR_INIT_FAILED; }

    /* Vertex buffer (full-screen quad). */
    D3D11_BUFFER_DESC vb_desc = {};
    vb_desc.ByteWidth = static_cast<UINT>(sizeof(kQuadVertices));
    vb_desc.Usage = D3D11_USAGE_DEFAULT;
    vb_desc.BindFlags = D3D11_BIND_VERTEX_BUFFER;
    D3D11_SUBRESOURCE_DATA vb_data = {};
    vb_data.pSysMem = kQuadVertices;
    hr = engine->device->CreateBuffer(&vb_desc, &vb_data, &engine->vertex_buffer);
    if (FAILED(hr)) { delete engine; return FRAMERN_ERR_INIT_FAILED; }

    /* Constant buffer. */
    D3D11_BUFFER_DESC cb_desc = {};
    cb_desc.ByteWidth = sizeof(ConstantBufferData);
    cb_desc.Usage = D3D11_USAGE_DYNAMIC;
    cb_desc.BindFlags = D3D11_BIND_CONSTANT_BUFFER;
    cb_desc.CPUAccessFlags = D3D11_CPU_ACCESS_WRITE;
    hr = engine->device->CreateBuffer(&cb_desc, nullptr, &engine->constant_buffer);
    if (FAILED(hr)) { delete engine; return FRAMERN_ERR_INIT_FAILED; }

    engine->initialized = true;
    *out_engine = engine;
    return FRAMERN_OK;
}

extern "C" FramernEngineResult framern_engine_set_viewport(
    void* engine, int32_t x, int32_t y, int32_t w, int32_t h, int visible) {
    if (!engine) return FRAMERN_ERR_NOT_INITIALIZED;
    auto* eng = static_cast<FramernEngine*>(engine);
    std::lock_guard<std::mutex> lock(eng->render_mutex);

    /* Simpan width/height/visible apa adanya — JANGAN di-clamp ke 1.
     * Guard w <= 0 || h <= 0 atau !visible dilakukan pada render. */
    eng->viewport_x = x;
    eng->viewport_y = y;
    eng->viewport_w = w;
    eng->viewport_h = h;
    eng->visible = (visible != 0);

    /* Buat atau perbarui child HWND target swapchain. */
    if (!eng->child_hwnd) {
        HINSTANCE hinst = ::GetModuleHandleW(nullptr);

        /* Daftarkan window class kustom untuk child HWND. Aman dipanggil
         * ulang: RegisterClassExW mengembalikan ERROR_CLASS_ALREADY_EXISTS
         * jika class sudah terdaftar, yang bukan error fatal. */
        static const wchar_t kChildClassName[] = L"FramernD3DChild";
        WNDCLASSEXW wcx = {};
        wcx.cbSize = sizeof(wcx);
        wcx.style = CS_HREDRAW | CS_VREDRAW;
        wcx.lpfnWndProc = ::DefWindowProcW;
        wcx.hInstance = hinst;
        wcx.hCursor = nullptr;
        wcx.hbrBackground = nullptr;
        wcx.lpszClassName = kChildClassName;
        ATOM atom = ::RegisterClassExW(&wcx);
        if (atom == 0 && ::GetLastError() != ERROR_CLASS_ALREADY_EXISTS) {
            return FRAMERN_ERR_INIT_FAILED;
        }

        eng->child_hwnd = ::CreateWindowExW(
            0, kChildClassName, L"framern_d3d_child",
            WS_CHILD | WS_CLIPSIBLINGS | WS_CLIPCHILDREN,
            x, y, w > 0 ? w : 1, h > 0 ? h : 1,
            eng->parent_hwnd, nullptr, hinst, nullptr);
        if (!eng->child_hwnd) {
            return FRAMERN_ERR_INIT_FAILED;
        }
        /* Awalnya disembunyikan hingga set_viewport dipanggil dengan visible=true. */
        ::ShowWindow(eng->child_hwnd, SW_HIDE);

        /* Attach swapchain D3D11 ke child HWND. */
        DXGI_SWAP_CHAIN_DESC1 sd = {};
        sd.Width = w > 0 ? w : 1;
        sd.Height = h > 0 ? h : 1;
        sd.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
        sd.Stereo = FALSE;
        sd.SampleDesc.Count = 1;
        sd.SampleDesc.Quality = 0;
        sd.Usage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
        sd.BufferCount = 2;
        sd.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
        sd.Flags = 0;
        sd.Scaling = DXGI_SCALING_NONE;

        ComPtr<IDXGIDevice> dxgi_device;
        ComPtr<IDXGIAdapter> adapter;
        ComPtr<IDXGIFactory2> factory;
        hr = eng->device->QueryInterface(__uuidof(IDXGIDevice),
                                         reinterpret_cast<void**>(&dxgi_device));
        if (FAILED(hr)) return FRAMERN_ERR_INIT_FAILED;
        hr = dxgi_device->GetAdapter(&adapter);
        if (FAILED(hr)) return FRAMERN_ERR_INIT_FAILED;
        hr = adapter->GetParent(__uuidof(IDXGIFactory2),
                                reinterpret_cast<void**>(&factory));
        if (FAILED(hr)) return FRAMERN_ERR_INIT_FAILED;

        hr = factory->CreateSwapChainForHwnd(
            eng->device.Get(), eng->child_hwnd, &sd, nullptr, nullptr,
            &eng->swapchain);
        if (FAILED(hr)) return FRAMERN_ERR_INIT_FAILED;

        factory->MakeWindowAssociation(eng->child_hwnd, DXGI_MWA_NO_ALT_ENTER);

        ComPtr<ID3D11Texture2D> back_buffer;
        hr = eng->swapchain->GetBuffer(0, __uuidof(ID3D11Texture2D),
                                       reinterpret_cast<void**>(&back_buffer));
        if (FAILED(hr)) return FRAMERN_ERR_INIT_FAILED;
        hr = eng->device->CreateRenderTargetView(
            back_buffer.Get(), nullptr, &eng->rtv);
        if (FAILED(hr)) return FRAMERN_ERR_INIT_FAILED;
    } else {
        /* Child HWND sudah ada — perbarui ukuran dan posisi.
         * Pakai HWND_TOP saat visible=true agar child HWND berada di
         * atas WebView2 (tidak tertimpa konten web). */
        ::SetWindowPos(eng->child_hwnd, HWND_TOP, x, y,
                       w > 0 ? w : 1, h > 0 ? h : 1,
                       SWP_SHOWWINDOW | SWP_NOACTIVATE);
    }

    ::ShowWindow(eng->child_hwnd, eng->visible ? SW_SHOW : SW_HIDE);
    return FRAMERN_OK;
}

extern "C" FramernEngineResult framern_engine_set_perf_mode(void* engine, int enabled) {
    if (!engine) return FRAMERN_ERR_NOT_INITIALIZED;
    auto* eng = static_cast<FramernEngine*>(engine);
    std::lock_guard<std::mutex> lock(eng->render_mutex);
    eng->perf_mode = enabled ? 1 : 0;
    return FRAMERN_OK;
}

extern "C" FramernEngineResult framern_engine_set_playhead(void* engine, float playhead) {
    if (!engine) return FRAMERN_ERR_NOT_INITIALIZED;
    auto* eng = static_cast<FramernEngine*>(engine);
    std::lock_guard<std::mutex> lock(eng->render_mutex);
    eng->playhead = playhead < 0.0f ? 0.0f : (playhead > 1.0f ? 1.0f : playhead);
    return FRAMERN_OK;
}

extern "C" FramernEngineResult framern_engine_load_scene(void* engine, const char* /*scene_json*/) {
    if (!engine) return FRAMERN_ERR_NOT_INITIALIZED;
    /* Tahap 1: scene description is accepted but not yet parsed into drawables. */
    return FRAMERN_OK;
}

extern "C" FramernEngineResult framern_engine_render(void* engine) {
    if (!engine) return FRAMERN_ERR_NOT_INITIALIZED;
    auto* eng = static_cast<FramernEngine*>(engine);
    if (!eng->initialized || !eng->device || !eng->context ||
        !eng->swapchain || !eng->rtv) {
        return FRAMERN_ERR_NOT_INITIALIZED;
    }

    std::lock_guard<std::mutex> lock(eng->render_mutex);

    /* Lewati seluruh rendering (termasuk ResizeBuffers/Present) jika
     * child HWND tidak visible atau ukuran tidak valid. width/height
     * disimpan apa adanya — tidak ada clamping ke 1 di sini. */
    if (!eng->visible || eng->viewport_w <= 0 || eng->viewport_h <= 0) {
        return FRAMERN_OK; /* nothing to draw */
    }

    /* Pastikan child HWND sesuai ukuran terkini (antisipasi jika diubah
     * lewat path lain tanpa set_viewport). */
    RECT rc;
    if (::GetClientRect(eng->child_hwnd, &rc)) {
        int32_t cw = rc.right - rc.left;
        int32_t ch = rc.bottom - rc.top;
        if (cw != eng->viewport_w || ch != eng->viewport_h) {
            /* Ukuran berubah — perlu ResizeBuffers. Lewati jika nol. */
            if (cw > 0 && ch > 0) {
                HRESULT hr = eng->swapchain->ResizeBuffers(
                    2, static_cast<UINT>(cw), static_cast<UINT>(ch),
                    DXGI_FORMAT_B8G8R8A8_UNORM, 0);
                if (FAILED(hr)) return FRAMERN_ERR_RENDER_FAILED;
                eng->viewport_w = cw;
                eng->viewport_h = ch;
                ComPtr<ID3D11Texture2D> back_buffer;
                hr = eng->swapchain->GetBuffer(0, __uuidof(ID3D11Texture2D),
                                               reinterpret_cast<void**>(&back_buffer));
                if (FAILED(hr)) return FRAMERN_ERR_RENDER_FAILED;
                eng->rtv.Reset();
                hr = eng->device->CreateRenderTargetView(
                    back_buffer.Get(), nullptr, &eng->rtv);
                if (FAILED(hr)) return FRAMERN_ERR_RENDER_FAILED;
            } else {
                return FRAMERN_OK;
            }
        }
    }

    D3D11_VIEWPORT vp = {};
    vp.TopLeftX = static_cast<float>(eng->viewport_x);
    vp.TopLeftY = static_cast<float>(eng->viewport_y);
    vp.Width = static_cast<float>(eng->viewport_w);
    vp.Height = static_cast<float>(eng->viewport_h);
    vp.MinDepth = 0.0f;
    vp.MaxDepth = 1.0f;
    eng->context->RSSetViewports(1, &vp);

    float clear_color[4] = {0.05f, 0.05f, 0.08f, 1.0f};
    eng->context->OMSetRenderTargets(1, eng->rtv.GetAddressOf(), nullptr);
    eng->context->ClearRenderTargetView(eng->rtv.Get(), clear_color);

    eng->context->VSSetShader(eng->vs.Get(), nullptr, 0);
    eng->context->PSSetShader(eng->ps.Get(), nullptr, 0);
    eng->context->IASetInputLayout(eng->input_layout.Get());

    UINT stride = sizeof(Vertex);
    UINT offset = 0;
    eng->context->IASetVertexBuffers(0, 1, eng->vertex_buffer.GetAddressOf(), &stride, &offset);
    eng->context->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);

    ConstantBufferData cb = {};
    cb.playhead = eng->playhead;
    cb.perf_mode = static_cast<float>(eng->perf_mode);
    cb.viewport_w = static_cast<float>(eng->viewport_w);
    cb.viewport_h = static_cast<float>(eng->viewport_h);

    D3D11_MAPPED_SUBRESOURCE mapped = {};
    HRESULT hr = eng->context->Map(
        eng->constant_buffer.Get(), 0, D3D11_MAP_WRITE_DISCARD, 0, &mapped);
    if (SUCCEEDED(hr)) {
        std::memcpy(mapped.pData, &cb, sizeof(cb));
        eng->context->Unmap(eng->constant_buffer.Get(), 0);
        eng->context->VSSetConstantBuffers(0, 1, eng->constant_buffer.GetAddressOf());
        eng->context->PSSetConstantBuffers(0, 1, eng->constant_buffer.GetAddressOf());
    }

    eng->context->Draw(4, 0);

    hr = eng->swapchain->Present(1, 0);
    if (hr == DXGI_ERROR_DEVICE_REMOVED || hr == DXGI_ERROR_DEVICE_RESET) {
        return FRAMERN_ERR_RENDER_FAILED;
    }
    return SUCCEEDED(hr) ? FRAMERN_OK : FRAMERN_ERR_RENDER_FAILED;
}

extern "C" FramernEngineResult framern_engine_destroy(void* engine) {
    if (!engine) return FRAMERN_ERR_INVALID_ARG;
    auto* eng = static_cast<FramernEngine*>(engine);
    release_engine_resources(eng);
    delete eng;
    return FRAMERN_OK;
}

extern "C" const char* framern_engine_version(void) {
    return "framern-engine-tahap-1/0.1.0 (C++20, Direct3D 11, child HWND)";
}
