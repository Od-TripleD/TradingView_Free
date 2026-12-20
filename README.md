# TradingViewFree (Python Headless Edition)

Bản chạy thuần Python (không cần giao diện desktop riêng, không cần cài Rust/Visual Studio).
Dùng trực tiếp TradingView Desktop hoặc Chrome Web làm nền, giữ toàn bộ bộ công cụ vẽ clone TradingView, tự động lọc Timeframe Visibility và chặn popup quảng cáo.

## Cách chạy
1. Cài thư viện Python:
   ```bat
   pip install -r requirements.txt
   ```
2. Chạy tool:
   ```bat
   python main.py
   ```
   *(Hoặc chạy ngầm không hiện cửa sổ đen bằng `pythonw main.py`.)*

Dữ liệu hình vẽ được lưu tại `%LOCALAPPDATA%\TradingViewFree\drawings.json`.
