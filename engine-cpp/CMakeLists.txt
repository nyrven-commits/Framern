cmake_minimum_required(VERSION 3.20)
project(framern_engine LANGUAGES C CXX)

set(FRAMERN_ENGINE_VERSION "0.1.0")

if (MSVC)
    set(CMAKE_CXX_STANDARD 20)
    set(CMAKE_CXX_STANDARD_REQUIRED ON)
    set(CMAKE_CXX_EXTENSIONS OFF)
    /* Static VC++ runtime agar DLL bebas ketergantungan VC++ Redistributable. */
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
    add_compile_options(/W4 /WX- /permissive- /O2 /Ob2)
    add_link_options(/NODEFAULTLIB:libcmt)
else()
    set(CMAKE_CXX_STANDARD 20)
    set(CMAKE_CXX_STANDARD_REQUIRED ON)
    add_compile_options(-Wall -Wextra -O2)
endif()

# Output a DLL named framern_engine so Tauri can side-load it.
add_library(framern_engine SHARED
    src/c_api.cpp
    src/d3d_viewport.cpp
)

target_include_directories(framern_engine PUBLIC
    ${CMAKE_SOURCE_DIR}/include
)

# Windows system libraries (part of the Windows SDK — no external deps).
target_link_libraries(framern_engine PRIVATE
    d3d11.lib
    d3dcompiler.lib
    dxgi.lib
    dxguid.lib
)

set_target_properties(framern_engine PROPERTIES
    WINDOWS_EXPORT_ALL_SYMBOLS ON
    OUTPUT_NAME framern_engine
    PREFIX ""
)

# Copy DLL next to Cargo artifacts so Rust can locate it at runtime.
add_custom_command(TARGET framern_engine POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E make_directory
        ${CMAKE_SOURCE_DIR}/../src-tauri/native
    COMMAND ${CMAKE_COMMAND} -E copy_if_different
        $<TARGET_FILE:framern_engine>
        ${CMAKE_SOURCE_DIR}/../src-tauri/native/framern_engine.dll
    COMMENT "Copying framern_engine.dll to src-tauri/native/"
    VERBATIM
)
