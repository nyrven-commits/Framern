#ifndef FRAMERN_C_API_H
#define FRAMERN_C_API_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Opaque handle to the native engine instance. */
typedef struct FramernEngine FramernEngine;

/* Result codes returned by C API functions. */
typedef enum FramernEngineResult {
    FRAMERN_OK = 0,
    FRAMERN_ERR_INVALID_ARG = -1,
    FRAMERN_ERR_INIT_FAILED = -2,
    FRAMERN_ERR_RENDER_FAILED = -3,
    FRAMERN_ERR_NOT_INITIALIZED = -4,
    FRAMERN_ERR_OUT_OF_MEMORY = -5,
} FramernEngineResult;

/* Initialize the native engine and attach a D3D11 swapchain to an existing
 * Win32 HWND. Returns a new engine handle on success. */
FramernEngineResult framern_engine_create(void** out_engine, void* hwnd);

/* Set the render viewport rectangle in physical (device) pixels.
 * `visible` mengontrol.Show/Hide child HWND target swapchain (1 = show,
 * 0 = hide). width/height disimpan apa adanya (tidak di-clamp ke 1);
 * guard w <= 0 || h <= 0 atau !visible dilakukan pada render. */
FramernEngineResult framern_engine_set_viewport(void* engine, int32_t x, int32_t y, int32_t w, int32_t h, int visible);

/* Enable/disable performance mode (flat matte render instead of full gradient). */
FramernEngineResult framern_engine_set_perf_mode(void* engine, int enabled);

/* Set the normalized playhead position (0.0 .. 1.0) driving the gradient. */
FramernEngineResult framern_engine_set_playhead(void* engine, float playhead);

/* Load a scene (placeholder for Tahap 1: accepts JSON-ish scene description,
 * currently stores it without parsing into drawable content). */
FramernEngineResult framern_engine_load_scene(void* engine, const char* scene_json);

/* Render one frame to the attached HWND swapchain. Call once per frame. */
FramernEngineResult framern_engine_render(void* engine);

/* Shutdown and release the engine handle and all D3D11 resources. */
FramernEngineResult framern_engine_destroy(void* engine);

/* Query the API version string (e.g. "framern-engine-tahap-1-0.1.0"). */
const char* framern_engine_version(void);

#ifdef __cplusplus
} /* extern "C" */
#endif

#endif /* FRAMERN_C_API_H */
